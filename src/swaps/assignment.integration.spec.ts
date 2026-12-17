import '../load-env.js';
import { ConflictException, ForbiddenException, HttpException, NotFoundException } from '@nestjs/common';
import { beforeAll, describe, expect, it } from 'vitest';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { getSwapFullBatteryFee } from '../config/swap-fee.config.js';
import { DEFAULT_CURRENCY } from '../config/default-currency.js';
import { db } from '../prisma/db.js';
import { LedgerService } from '../ledger/ledger.service.js';
import { toCents } from '../ledger/money.js';
import { LEDGER_REFERENCE_PATTERN } from '../ledger/ledger-reference.js';
import { ensureReceiptSequence, ensureSystemLedgerAccounts } from '../ledger/system-accounts.js';
import { PrismaService } from '../prisma.service.js';
import type { UploadsService } from '../uploads/uploads.service.js';
import { AssignmentService } from './assignment.service.js';
import { SwapStartService } from './swap-start.service.js';

const errorCode = (error: unknown) =>
  ((error as HttpException).getResponse() as { code?: string }).code;

/** Real Postgres (DATABASE_URL). Use a disposable database. */
describe.sequential('AssignmentService swap lifecycle (integration)', { timeout: 120_000 }, () => {
  const prisma = { db } as PrismaService;
  const ledger = new LedgerService(prisma);
  let photoSeq = 0;
  const deletedPhotos: string[] = [];
  const uploads = {
    saveSwapVerificationPhoto: async () => ({ path: `swap-verification-photos/test-${++photoSeq}.jpg` }),
    replaceStoredImageUrl: () => undefined,
    deleteStoredImageUrlBestEffort: (url: string) => {
      deletedPhotos.push(url);
    },
  } as unknown as UploadsService;
  const service = new AssignmentService(prisma, ledger, uploads);
  const swapStart = new SwapStartService(prisma);
  const ref = `a${Date.now()}`;
  let seq = 0;
  const uniq = (label: string) => `${ref}-${label}-${++seq}`;
  const file = { buffer: Buffer.from('x') } as Express.Multer.File;

  let roleId: number;
  let companyAccountId: number;
  const rate = () => getSwapFullBatteryFee();

  beforeAll(async () => {
    process.env['SWAP_FULL_BATTERY_FEE'] = '2.4';
    process.env['SWAP_MAX_INCOMING_SOC'] = '20';
    await db.connect({ url: process.env['DATABASE_URL']! });
    await ensureSystemLedgerAccounts(db);
    await ensureReceiptSequence(db);
    roleId = (await db.orm.public.Role.orderBy((r) => r.id.asc()).first())!.id;
    companyAccountId = (
      await db.orm.public.CompanyAccount.create({
        name: 'swap co',
        accountNumber: uniq('co'),
        currency: DEFAULT_CURRENCY,
        balance: '100000.00',
      })
    ).id;
  });

  const actorOf = (user: { id: number; username: string }, stationId: number | null): AuthenticatedUser => ({
    sub: user.id,
    username: user.username,
    type: 'swapper',
    roleId,
    stationId,
    adminBypass: false,
  });

  /** One fresh rider + bike (with mounted pack) + station with a charged shelf pack + swapper. */
  async function scenario(walletBalance: number) {
    const n = uniq('sc');
    const mkUser = (type: 'rider' | 'swapper' | 'agent', extra: Record<string, unknown> = {}) =>
      db.orm.public.User.create({
        username: `${n}-${type}`,
        firstName: type,
        lastName: 't',
        email: `${n}-${type}@example.com`,
        type,
        roleId,
        isActive: true,
        ...extra,
      });

    const owner = await db.orm.public.Owner.create({ name: n, status: 'active' });
    const station = await db.orm.public.Station.create({ code: n, name: n });
    const swapper = await mkUser('swapper', { stationId: station.id });
    const rider = await mkUser('rider', { ownerId: owner.id });
    const riderWallet = await db.orm.public.Wallet.create({
      userId: rider.id,
      balance: '0.00',
      currency: DEFAULT_CURRENCY,
    });
    const card = await db.orm.public.NfcCard.create({
      token: n,
      serialNumber: n,
      type: 'x',
      status: 'active',
      userId: rider.id,
    });
    const oldPack = await db.orm.public.Battery.create({ serialNumber: `${n}-old`, status: 'in_use', soc: 10 });
    const newPack = await db.orm.public.Battery.create({
      serialNumber: `${n}-new`,
      status: 'available',
      soc: 100,
      stationId: station.id,
    });
    const bike = await db.orm.public.Bike.create({
      plateNumber: n,
      serialNumber: n,
      model: 'm',
      ownerId: owner.id,
      userId: rider.id,
      currentBatteryId: oldPack.id,
    });

    if (walletBalance > 0) {
      const agentUser = await mkUser('agent');
      const agent = await db.orm.public.Agent.create({ name: 'a', status: 'active', userId: agentUser.id });
      const agentWallet = await db.orm.public.Wallet.create({
        agentId: agent.id,
        balance: '0.00',
        currency: DEFAULT_CURRENCY,
      });
      await db.transaction(async (tx) => {
        await ledger.creditFloatInTx(tx, {
          walletId: agentWallet.id,
          companyAccountId,
          amount: walletBalance,
          externalReference: uniq('fund'),
        });
        await ledger.transferAgentFloatInTx(tx, {
          agentWalletId: agentWallet.id,
          targetWalletId: riderWallet.id,
          amount: walletBalance,
          externalReference: uniq('topup'),
          actorUserId: agentUser.id,
        });
      });
    }

    const dto = (incomingSoc = 10) => ({
      userId: rider.id,
      stationId: station.id,
      bikeId: bike.id,
      cardId: card.id,
      incomingBatterySerialNumber: oldPack.serialNumber,
      outgoingBatterySerialNumber: newPack.serialNumber,
      incomingSoc,
    });
    return {
      owner,
      station,
      swapper,
      rider,
      riderWallet,
      card,
      oldPack,
      newPack,
      bike,
      actor: actorOf(swapper, station.id),
      dto,
    };
  }

  const walletBalance = async (id: number) => toCents((await db.orm.public.Wallet.first({ id }))!.balance);
  const revenue = async () =>
    toCents((await db.orm.public.RevenueAccount.where({ code: 'swap_fees' }).first())!.balance);

  it('assign → photo → completed: fee debited once, packs swapped, fee inputs frozen', async () => {
    const s = await scenario(100);
    const revenueBefore = await revenue();

    const assigned = await service.assignBattery(s.dto(10), s.actor);
    const swapId = assigned.assignment.swapId;
    expect(assigned.assignment.cardId).toBe(s.card.id);
    expect(assigned.assignment.feeQuote.fee).toBe(0);
    expect(await walletBalance(s.riderWallet.id)).toBe(10000); // nothing debited at assign

    const photo = await service.uploadBatteryPercentagePhoto(swapId, file, 90, s.actor);
    const expectedFee = Math.round(((90 - 10) / 100) * rate() * 100) / 100;
    expect(photo.feeQuote.fee).toBe(expectedFee);

    const row = await db.orm.public.SwapTransaction.first({ id: swapId });
    expect(row!.cardId).toBe(s.card.id);
    expect(Number(row!.fullBatteryFee)).toBe(rate());
    expect([row!.incomingSoc, row!.outgoingSoc]).toEqual([10, 90]);

    const done = await service.completeSwap(swapId, 'completed', {}, s.actor);
    expect(done.status).toBe('completed');
    expect(done.paymentStatus).toBe('captured');
    expect(await walletBalance(s.riderWallet.id)).toBe(10000 - toCents(expectedFee));
    expect(await revenue()).toBe(revenueBefore + toCents(expectedFee));

    const bike = await db.orm.public.Bike.first({ id: s.bike.id });
    expect(bike!.currentBatteryId).toBe(s.newPack.id);
    const returned = await db.orm.public.Battery.first({ id: s.oldPack.id });
    expect([returned!.status, returned!.stationId, returned!.soc]).toEqual(['charging', s.station.id, 10]);
    const issued = await db.orm.public.Battery.first({ id: s.newPack.id });
    expect([issued!.status, issued!.stationId, issued!.soc, issued!.cycleCount]).toEqual(['in_use', null, 90, 1]);

    const ledgerRow = await db.orm.public.LedgerTransaction.first({ swapTransactionId: swapId });
    expect(done.walletBalanceAfter).toBe((10000 - toCents(expectedFee)) / 100);
    const completed = await db.orm.public.SwapTransaction.first({ id: swapId });
    expect(completed!.paymentReference).toBe(ledgerRow!.reference);
    expect(completed!.paymentReference).toMatch(LEDGER_REFERENCE_PATTERN);
    expect(ledgerRow!.actorUserId).toBe(s.swapper.id);
  });

  it('rejects any transition out of a terminal state (cancel/fail after completed)', async () => {
    const s = await scenario(100);
    const { assignment } = await service.assignBattery(s.dto(10), s.actor);
    await service.uploadBatteryPercentagePhoto(assignment.swapId, file, 80, s.actor);
    await service.completeSwap(assignment.swapId, 'completed', {}, s.actor);
    const balance = await walletBalance(s.riderWallet.id);

    for (const action of ['cancelled', 'failed'] as const) {
      await expect(service.completeSwap(assignment.swapId, action, {}, s.actor)).rejects.toSatisfy(
        (e) => errorCode(e) === 'swaps.invalidTransition',
      );
    }
    await expect(
      service.completeSwap(assignment.swapId, 'collected' as never, {}, s.actor),
    ).rejects.toSatisfy((e) => errorCode(e) === 'swaps.invalidAction');

    expect(await walletBalance(s.riderWallet.id)).toBe(balance);
    expect((await db.orm.public.Bike.first({ id: s.bike.id }))!.currentBatteryId).toBe(s.newPack.id);
  });

  it('parallel completes charge the rider exactly once (losers replay the result)', async () => {
    const s = await scenario(100);
    const { assignment } = await service.assignBattery(s.dto(10), s.actor);
    await service.uploadBatteryPercentagePhoto(assignment.swapId, file, 100, s.actor);

    const results = await Promise.all(
      Array.from({ length: 5 }, () => service.completeSwap(assignment.swapId, 'completed', {}, s.actor)),
    );

    expect(results.map((r) => r.status)).toEqual(Array(5).fill('completed'));
    expect(new Set(results.map((r) => r.walletBalanceAfter)).size).toBe(1);
    const feeTxs = (await db.orm.public.LedgerTransaction.where({ swapTransactionId: assignment.swapId }).all()).filter(
      (t) => t.kind === 'swap_fee',
    );
    expect(feeTxs).toHaveLength(1);
    expect(await walletBalance(s.riderWallet.id)).toBe(10000 - toCents(Math.round(0.9 * rate() * 100) / 100));
  });

  it('cannot complete before the photo / fee is finalized', async () => {
    const s = await scenario(100);
    const { assignment } = await service.assignBattery(s.dto(10), s.actor);
    await expect(service.completeSwap(assignment.swapId, 'completed', {}, s.actor)).rejects.toSatisfy(
      (e) => errorCode(e) === 'swaps.verificationPhotoRequired',
    );
  });

  it('blocks assign when the wallet cannot cover the worst-case fee', async () => {
    const s = await scenario(0.5);
    await expect(service.assignBattery(s.dto(10), s.actor)).rejects.toSatisfy(
      (e) => errorCode(e) === 'swaps.insufficientBalanceForSwap',
    );
    expect((await db.orm.public.Battery.first({ id: s.newPack.id }))!.status).toBe('available');
  });

  it('allows only one open swap per bike', async () => {
    const s = await scenario(100);
    await service.assignBattery(s.dto(10), s.actor);
    const second = await db.orm.public.Battery.create({
      serialNumber: uniq('second'),
      status: 'available',
      soc: 100,
      stationId: s.station.id,
    });
    await expect(
      service.assignBattery({ ...s.dto(10), outgoingBatterySerialNumber: second.serialNumber }, s.actor),
    ).rejects.toSatisfy((e) => errorCode(e) === 'swaps.swapAlreadyInProgress');
  });

  it('a swapper cannot act on another station, nor name another swapper', async () => {
    const s = await scenario(100);
    const other = await scenario(0);
    await expect(service.assignBattery(s.dto(10), other.actor)).rejects.toBeInstanceOf(ForbiddenException);

    await expect(
      service.assignBattery({ ...s.dto(10), swapperId: other.swapper.id }, s.actor),
    ).rejects.toSatisfy((e) => errorCode(e) === 'swaps.operatorMismatch');

    const { assignment } = await service.assignBattery(s.dto(10), s.actor);
    await expect(
      service.uploadBatteryPercentagePhoto(assignment.swapId, file, 50, other.actor),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.completeSwap(assignment.swapId, 'cancelled', {}, other.actor)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('locks the fee once finalized (admin may redo)', async () => {
    const s = await scenario(100);
    const { assignment } = await service.assignBattery(s.dto(10), s.actor);
    await service.uploadBatteryPercentagePhoto(assignment.swapId, file, 60, s.actor);
    await expect(
      service.uploadBatteryPercentagePhoto(assignment.swapId, file, 10, s.actor),
    ).rejects.toSatisfy((e) => errorCode(e) === 'swaps.feeLocked');
    const admin = { ...s.actor, type: 'admin' as const, adminBypass: true };
    await expect(service.uploadBatteryPercentagePhoto(assignment.swapId, file, 70, admin)).resolves.toBeTruthy();
  });

  it('cancel releases the reserved pack and charges nothing', async () => {
    const s = await scenario(100);
    const { assignment } = await service.assignBattery(s.dto(10), s.actor);
    expect((await db.orm.public.Battery.first({ id: s.newPack.id }))!.status).toBe('in_use');

    await service.completeSwap(assignment.swapId, 'cancelled', {}, s.actor);

    expect((await db.orm.public.Battery.first({ id: s.newPack.id }))!.status).toBe('available');
    expect((await db.orm.public.Bike.first({ id: s.bike.id }))!.currentBatteryId).toBe(s.oldPack.id);
    expect(await walletBalance(s.riderWallet.id)).toBe(10000);
  });

  it('refund returns the fee to the wallet and revenue, once', async () => {
    const s = await scenario(100);
    const revenueBefore = await revenue();
    const { assignment } = await service.assignBattery(s.dto(10), s.actor);
    await service.uploadBatteryPercentagePhoto(assignment.swapId, file, 90, s.actor);
    await service.completeSwap(assignment.swapId, 'completed', {}, s.actor);

    const captured = await db.orm.public.SwapTransaction.first({ id: assignment.swapId });
    const reversed = await service.refundSwap(assignment.swapId, s.actor, 'wrong pack');
    expect(reversed.status).toBe('reversed');
    const refunded = await db.orm.public.SwapTransaction.first({ id: assignment.swapId });
    expect(refunded!.paymentReference).toMatch(LEDGER_REFERENCE_PATTERN);
    expect(refunded!.paymentReference).not.toBe(captured!.paymentReference);
    expect(reversed.paymentStatus).toBe('reversed');
    expect(await walletBalance(s.riderWallet.id)).toBe(10000);
    expect(await revenue()).toBe(revenueBefore);

    await expect(service.refundSwap(assignment.swapId, s.actor)).rejects.toSatisfy(
      (e) => errorCode(e) === 'swaps.notRefundable',
    );
  });
  it("assign rejects a card that is not the rider's, or is inactive", async () => {
    const s = await scenario(100);
    const other = await scenario(0);
    await expect(service.assignBattery({ ...s.dto(10), cardId: other.card.id }, s.actor)).rejects.toSatisfy(
      (e) => errorCode(e) === 'swaps.cardUserMismatch',
    );

    await db.orm.public.NfcCard.where({ id: s.card.id }).update({ status: 'blocked' });
    await expect(service.assignBattery(s.dto(10), s.actor)).rejects.toSatisfy(
      (e) => errorCode(e) === 'swaps.cardInactive',
    );
    expect((await db.orm.public.Battery.first({ id: s.newPack.id }))!.status).toBe('available');
  });

  describe('retries (idempotency)', () => {
    const key = () => uniq('idem');
    const swapsFor = async (bikeId: number) => db.orm.public.SwapTransaction.where({ bikeId }).all();

    it('assign retried with the same key returns the original swap, created once', async () => {
      const s = await scenario(100);
      const idempotencyKey = key();

      const first = await service.assignBattery({ ...s.dto(10), idempotencyKey }, s.actor);
      const retry = await service.assignBattery({ ...s.dto(10), idempotencyKey }, s.actor);

      expect(retry).toEqual(first);
      expect(await swapsFor(s.bike.id)).toHaveLength(1);
      const row = await db.orm.public.SwapTransaction.first({ id: first.assignment.swapId });
      expect(row!.idempotencyKey).toBe(`${s.actor.sub}:${idempotencyKey}`);
    });

    it('assign replays the current status after the swap has moved on', async () => {
      const s = await scenario(100);
      const idempotencyKey = key();
      const { assignment } = await service.assignBattery({ ...s.dto(10), idempotencyKey }, s.actor);
      await service.uploadBatteryPercentagePhoto(assignment.swapId, file, 90, s.actor);
      await service.completeSwap(assignment.swapId, 'completed', {}, s.actor);

      const late = await service.assignBattery({ ...s.dto(10), idempotencyKey }, s.actor);
      expect(late.assignment.swapId).toBe(assignment.swapId);
      expect(late.assignment.status).toBe('completed');
      expect(late.assignment.feeQuote).toEqual(assignment.feeQuote);
    });

    it('parallel assigns with one key all return the same swap', async () => {
      const s = await scenario(100);
      const idempotencyKey = key();

      const results = await Promise.all(
        Array.from({ length: 5 }, () => service.assignBattery({ ...s.dto(10), idempotencyKey }, s.actor)),
      );

      expect(new Set(results.map((r) => r.assignment.swapId)).size).toBe(1);
      expect(await swapsFor(s.bike.id)).toHaveLength(1);
    });

    it('a key reused for a different request is a 409, and nothing changes', async () => {
      const s = await scenario(100);
      const idempotencyKey = key();
      await service.assignBattery({ ...s.dto(10), idempotencyKey }, s.actor);

      await expect(service.assignBattery({ ...s.dto(15), idempotencyKey }, s.actor)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(await swapsFor(s.bike.id)).toHaveLength(1);
    });

    it("keys are scoped per operator: another operator's key never replays this swap", async () => {
      const s = await scenario(100);
      const other = await scenario(100);
      const idempotencyKey = key();
      await service.assignBattery({ ...s.dto(10), idempotencyKey }, s.actor);

      const theirs = await service.assignBattery({ ...other.dto(10), idempotencyKey }, other.actor);
      expect(theirs.assignment.bikeId).toBe(other.bike.id);
    });

    it('without a key a retry is still rejected as a swap in progress', async () => {
      const s = await scenario(100);
      await service.assignBattery(s.dto(10), s.actor);
      await expect(service.assignBattery(s.dto(10), s.actor)).rejects.toSatisfy(
        (e) => errorCode(e) === 'swaps.swapAlreadyInProgress',
      );
    });

    it('a retried complete returns the swap and charges once', async () => {
      const s = await scenario(100);
      const { assignment } = await service.assignBattery(s.dto(10), s.actor);
      await service.uploadBatteryPercentagePhoto(assignment.swapId, file, 90, s.actor);

      const first = await service.completeSwap(assignment.swapId, 'completed', {}, s.actor);
      const balance = await walletBalance(s.riderWallet.id);
      const retry = await service.completeSwap(assignment.swapId, 'completed', {}, s.actor);

      expect(retry).toEqual(first);
      expect(await walletBalance(s.riderWallet.id)).toBe(balance);
      const feeTxs = (await db.orm.public.LedgerTransaction.where({ swapTransactionId: assignment.swapId }).all()).filter(
        (t) => t.kind === 'swap_fee',
      );
      expect(feeTxs).toHaveLength(1);
    });

    it('a retried cancel returns the swap and leaves the pack on the shelf', async () => {
      const s = await scenario(100);
      const { assignment } = await service.assignBattery(s.dto(10), s.actor);

      await service.completeSwap(assignment.swapId, 'cancelled', {}, s.actor);
      const retry = await service.completeSwap(assignment.swapId, 'cancelled', {}, s.actor);

      expect(retry.status).toBe('cancelled');
      expect((await db.orm.public.Battery.first({ id: s.newPack.id }))!.status).toBe('available');
      await expect(service.completeSwap(assignment.swapId, 'completed', {}, s.actor)).rejects.toSatisfy(
        (e) => errorCode(e) === 'swaps.invalidTransition',
      );
    });

    it('a retried photo upload with the same SOC replays; a different SOC is still locked', async () => {
      const s = await scenario(100);
      const { assignment } = await service.assignBattery(s.dto(10), s.actor);

      const first = await service.uploadBatteryPercentagePhoto(assignment.swapId, file, 90, s.actor);
      const retry = await service.uploadBatteryPercentagePhoto(assignment.swapId, file, 90, s.actor);

      expect(retry).toEqual(first);
      const readings = await db.orm.public.BatteryReading.where({
        swapTransactionId: assignment.swapId,
        direction: 'out',
      }).all();
      expect(readings).toHaveLength(1);
      await expect(
        service.uploadBatteryPercentagePhoto(assignment.swapId, file, 80, s.actor),
      ).rejects.toSatisfy((e) => errorCode(e) === 'swaps.feeLocked');
    });

    it('parallel duplicate photo uploads keep one photo and discard the rest', async () => {
      const s = await scenario(100);
      const { assignment } = await service.assignBattery(s.dto(10), s.actor);
      const deletedBefore = deletedPhotos.length;

      const results = await Promise.all(
        Array.from({ length: 3 }, () => service.uploadBatteryPercentagePhoto(assignment.swapId, file, 90, s.actor)),
      );

      const stored = (await db.orm.public.SwapTransaction.first({ id: assignment.swapId }))!.batteryPercentagePhotoUrl;
      expect(results.map((r) => r.swap.batteryPercentagePhotoUrl)).toEqual(Array(3).fill(stored));
      expect(new Set(results.map((r) => r.feeQuote.fee)).size).toBe(1);
      const readings = await db.orm.public.BatteryReading.where({
        swapTransactionId: assignment.swapId,
        direction: 'out',
      }).all();
      expect(readings).toHaveLength(1);
      const discarded = deletedPhotos.slice(deletedBefore);
      expect(discarded).not.toContain(stored);
      // Uploads that read the swap before the winner committed saved a photo; each one is discarded.
      expect(discarded.length).toBeLessThanOrEqual(2);
    });
  });

  describe('nfc tap', () => {
    it('resolves the tapped card to rider, bike and mounted pack, ready for assign', async () => {
      const s = await scenario(100);
      const view = await swapStart.lookupByNfcToken(` ${s.card.token} `, s.actor);

      expect(view.id).toBe(s.oldPack.id);
      expect(view.serialNumber).toBe(s.oldPack.serialNumber);
      expect(view.bike?.id).toBe(s.bike.id);
      expect(view.rider?.id).toBe(s.rider.id);
      expect(view.rider?.riderWallet?.id).toBe(s.riderWallet.id);
      expect(view.card).toEqual({
        id: s.card.id,
        serialNumber: s.card.serialNumber,
        type: s.card.type,
        status: 'active',
        expiresAt: null,
      });

      const { assignment } = await service.assignBattery(
        {
          userId: view.rider!.id,
          stationId: s.station.id,
          bikeId: view.bike!.id,
          cardId: view.card.id,
          incomingBatterySerialNumber: view.serialNumber,
          outgoingBatterySerialNumber: s.newPack.serialNumber,
          incomingSoc: 10,
        },
        s.actor,
      );
      expect(assignment.cardId).toBe(s.card.id);
    });

    it('404s on an unknown token', async () => {
      const s = await scenario(0);
      await expect(swapStart.lookupByNfcToken(uniq('nope'), s.actor)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects an inactive or unassigned card', async () => {
      const s = await scenario(0);
      await db.orm.public.NfcCard.where({ id: s.card.id }).update({ status: 'blocked' });
      await expect(swapStart.lookupByNfcToken(s.card.token, s.actor)).rejects.toSatisfy(
        (e) => errorCode(e) === 'swaps.cardInactive',
      );

      const loose = await db.orm.public.NfcCard.create({
        token: uniq('loose'),
        serialNumber: uniq('loose'),
        type: 'x',
        status: 'active',
      });
      await expect(swapStart.lookupByNfcToken(loose.token, s.actor)).rejects.toSatisfy(
        (e) => errorCode(e) === 'swaps.cardUnassigned',
      );
    });

    it('rejects a bike without a pack, or a rider without a bike', async () => {
      const s = await scenario(0);
      await db.orm.public.Bike.where({ id: s.bike.id }).update({ currentBatteryId: null });
      await expect(swapStart.lookupByNfcToken(s.card.token, s.actor)).rejects.toSatisfy(
        (e) => errorCode(e) === 'swaps.bikeNoMountedPack',
      );

      await db.orm.public.Bike.where({ id: s.bike.id }).update({ userId: null });
      await expect(swapStart.lookupByNfcToken(s.card.token, s.actor)).rejects.toSatisfy(
        (e) => errorCode(e) === 'swaps.riderNoBike',
      );
    });

    it('rejects an expired card at tap and at assign; a future expiry still works', async () => {
      const s = await scenario(100);
      await db.orm.public.NfcCard.where({ id: s.card.id }).update({ expiresAt: new Date(Date.now() + 3_600_000) });
      const view = await swapStart.lookupByNfcToken(s.card.token, s.actor);
      expect(view.card.expiresAt).toBeInstanceOf(Date);

      await db.orm.public.NfcCard.where({ id: s.card.id }).update({ expiresAt: new Date(Date.now() - 1000) });
      await expect(swapStart.lookupByNfcToken(s.card.token, s.actor)).rejects.toSatisfy(
        (e) => errorCode(e) === 'swaps.cardExpired',
      );
      await expect(service.assignBattery(s.dto(10), s.actor)).rejects.toSatisfy(
        (e) => errorCode(e) === 'swaps.cardExpired',
      );
    });

    it('is forbidden for a swapper without a station', async () => {
      const s = await scenario(0);
      await expect(swapStart.lookupByNfcToken(s.card.token, actorOf(s.swapper, null))).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });
  });
});
