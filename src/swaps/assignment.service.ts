import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { apiBadRequest } from '../errors/api-error.js';
import {
  calculateSwapFeeAtAssign,
  calculateSwapFeeFromSoc,
  getSwapFullBatteryFee,
  getSwapMaxIncomingSoc,
  parseOperatorSocPercent,
} from '../config/swap-fee.config.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { SwapsCodes, UploadsCodes } from '../errors/codes.js';
import { asNumeric } from '../prisma/errors.js';
import type { SwapStatus, SwapTransaction } from '../prisma/types.js';
import { PrismaService } from '../prisma.service.js';
import { batteryStatusAtStation } from '../batteries/battery-status.js';
import { assertCardUsable } from '../cards/card-usability.js';
import { AssignBatteryDto } from './assign-battery.dto.js';
import { recordBatteryReading } from './record-battery-reading.js';
import { assertRiderBelongsToOwner } from '../fleet/fleet-rules.js';
import { LedgerService, type LedgerTx } from '../ledger/ledger.service.js';
import { toCents } from '../ledger/money.js';
import { requireSwapOperator } from './require-swap-operator.js';
import { requireSwapper } from './require-swapper.js';
import { resolvePayerWallet } from './resolve-payer-wallet.js';
import { statusTimestampsForTransition } from './swap-status-timestamps.js';
import {
  canTransition,
  isOpenSwapStatus,
  SWAP_COMPLETE_ACTIONS,
  type SwapCompleteAction,
} from './swap-state-machine.js';
import type { CompleteSwapDto } from './complete-swap.dto.js';
import { UploadsService } from '../uploads/uploads.service.js';
import {
  toSwapOperateView,
  type SwapBatteryPercentageResult,
  type SwapOperateView,
} from './swap-operate-view.js';

type SwapCustody = {
  bikeId: number;
  stationId: number;
  oldBatteryId: number | null;
  newBatteryId: number | null;
};

/** Response of POST /swaps/assign; also rebuilt from the stored swap when an idempotent retry replays it. */
function toAssignResult(
  swap: SwapTransaction,
  station: { id: number; code: string },
  pack: { id: number; serialNumber: string; soc: number | null; soh: number | null },
  currency: string,
) {
  const feeQuoteAtAssign = calculateSwapFeeAtAssign(
    swap.incomingSoc ?? 0,
    swap.fullBatteryFee != null ? Number(swap.fullBatteryFee) : undefined,
  );
  return {
    assignment: {
      swapId: swap.id,
      userId: swap.userId,
      bikeId: swap.bikeId,
      stationId: station.id,
      batteryId: pack.id,
      serialNumber: pack.serialNumber,
      status: swap.status,
      soc: pack.soc,
      soh: pack.soh,
      stationCode: station.code,
      cardId: swap.cardId,
      feeQuote: {
        ...feeQuoteAtAssign,
        currency,
      },
    },
    swap: toSwapOperateView(swap),
  };
}

type AssignBatteryResult = ReturnType<typeof toAssignResult>;

@Injectable()
export class AssignmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly uploadsService: UploadsService,
  ) {}

  private async getSwapScalarsOrThrow(swapId: number): Promise<SwapTransaction> {
    const row = await this.prisma.db.orm.public.SwapTransaction.first({ id: swapId });
    if (!row) {
      throw new NotFoundException(`Swap transaction with id ${swapId} not found`);
    }
    return row;
  }

  /** Station executives may only act on their own station; admins (adminBypass) may act anywhere. */
  private assertStationScope(actor: AuthenticatedUser, stationId: number): void {
    if (actor.adminBypass) {
      return;
    }
    if (actor.type !== 'swapper' || actor.stationId == null || actor.stationId !== stationId) {
      throw new ForbiddenException('You may only operate swaps at your assigned station');
    }
  }

  /** The swapper recorded on a swap is the signed-in swapper; only admins may name someone else. */
  private resolveSwapperId(actor: AuthenticatedUser, requested: number | undefined): number {
    if (actor.type === 'swapper') {
      if (requested !== undefined && requested !== actor.sub) {
        apiBadRequest(SwapsCodes.operatorMismatch);
      }
      return actor.sub;
    }
    if (requested === undefined) {
      apiBadRequest(SwapsCodes.operatorRequired);
    }
    return requested;
  }

  private auditActor(actor: AuthenticatedUser): string {
    return `user:${actor.sub}`;
  }

  /** Ensures scanned serial is the pack currently on the bike (assign guard). */
  private async assertIncomingSerialMatchesBike(bikeId: number, serialNumber: string): Promise<void> {
    const bike = await this.prisma.db.orm.public.Bike.where({ id: bikeId })
      .include('currentBattery')
      .first();

    if (!bike) {
      throw new NotFoundException(`Bike with id ${bikeId} not found`);
    }

    const normalizedSerial = serialNumber.trim();
    if (normalizedSerial === '') {
      apiBadRequest(SwapsCodes.incomingSerialRequired);
    }

    const incoming = await this.prisma.db.orm.public.Battery.where({
      serialNumber: normalizedSerial,
    }).first();

    if (!incoming) {
      throw new NotFoundException('No battery found with this serial number');
    }

    if (incoming.id !== bike.currentBatteryId) {
      apiBadRequest(SwapsCodes.incomingSerialMismatch);
    }
  }

  private normalizeSerial(serial: string | undefined, code: (typeof SwapsCodes)[keyof typeof SwapsCodes]): string {
    const normalized = serial?.trim() ?? '';
    if (normalized === '') {
      apiBadRequest(code);
    }
    return normalized;
  }

  /** Keys are namespaced per actor so one operator can never replay (or read) another's swap. */
  private scopeIdempotencyKey(actor: AuthenticatedUser, key: string | undefined): string | undefined {
    const trimmed = key?.trim();
    return trimmed ? `${actor.sub}:${trimmed}` : undefined;
  }

  /**
   * Assign is idempotent per `dto.idempotencyKey`: a retry (e.g. after a mobile timeout) returns the
   * swap the first attempt created instead of `swapAlreadyInProgress`.
   */
  async assignBattery(dto: AssignBatteryDto, actor: AuthenticatedUser): Promise<AssignBatteryResult> {
    const scopedKey = this.scopeIdempotencyKey(actor, dto.idempotencyKey);

    const existing = scopedKey ? await this.replayAssign(scopedKey, dto, actor) : null;
    if (existing) {
      return existing;
    }

    try {
      return await this.assignOnce(dto, actor, scopedKey);
    } catch (error) {
      // Concurrent retries with one key: the loser blocks on the bike lock, then sees the winner's open
      // swap (or hits the unique index). Return the winner's result.
      if (scopedKey) {
        const raced = await this.replayAssign(scopedKey, dto, actor);
        if (raced) {
          return raced;
        }
      }
      throw error;
    }
  }

  private async replayAssign(
    scopedKey: string,
    dto: AssignBatteryDto,
    actor: AuthenticatedUser,
  ): Promise<AssignBatteryResult | null> {
    return this.prisma.db.transaction(async (tx) => {
      const swap = await tx.orm.public.SwapTransaction.first({ idempotencyKey: scopedKey });
      if (!swap) {
        return null;
      }
      this.assertStationScope(actor, swap.stationId);

      const pack = swap.newBatteryId != null ? await tx.orm.public.Battery.first({ id: swap.newBatteryId }) : null;
      const sameRequest =
        swap.userId === dto.userId &&
        swap.bikeId === dto.bikeId &&
        swap.stationId === dto.stationId &&
        swap.cardId === dto.cardId &&
        swap.incomingSoc === dto.incomingSoc &&
        pack != null &&
        pack.serialNumber.toLowerCase() === dto.outgoingBatterySerialNumber.trim().toLowerCase();
      if (!sameRequest) {
        throw new ConflictException('Idempotency key was already used for a different swap');
      }

      const station = await tx.orm.public.Station.first({ id: swap.stationId });
      const payer = await tx.orm.public.User.first({ id: swap.userId });
      if (!station || !payer) {
        throw new NotFoundException(`Swap transaction with id ${swap.id} is missing its station or rider`);
      }
      const wallet = await resolvePayerWallet(tx, payer);

      return toAssignResult(swap, station, pack, wallet.currency);
    });
  }

  private async assignOnce(
    dto: AssignBatteryDto,
    actor: AuthenticatedUser,
    scopedKey: string | undefined,
  ): Promise<AssignBatteryResult> {
    this.assertStationScope(actor, dto.stationId);
    const swapperId = this.resolveSwapperId(actor, dto.swapperId);
    await requireSwapper(this.prisma, swapperId);

    const rider = await requireSwapOperator(this.prisma, dto.userId);

    const bike = await this.prisma.db.orm.public.Bike.where({ id: dto.bikeId })
      .include('currentBattery')
      .first();

    if (!bike) {
      throw new NotFoundException(`Bike with id ${dto.bikeId} not found`);
    }

    const station = await this.prisma.db.orm.public.Station.first({ id: dto.stationId });

    if (!station) {
      throw new NotFoundException(`Station with id ${dto.stationId} not found`);
    }

    if (bike.currentBatteryId == null) {
      apiBadRequest(SwapsCodes.bikeNoMountedPack);
    }

    const incomingSerial = this.normalizeSerial(
      dto.incomingBatterySerialNumber,
      SwapsCodes.incomingSerialRequired,
    );
    const outgoingSerial = this.normalizeSerial(
      dto.outgoingBatterySerialNumber,
      SwapsCodes.outgoingSerialRequired,
    );

    if (incomingSerial.toLowerCase() === outgoingSerial.toLowerCase()) {
      apiBadRequest(SwapsCodes.outgoingIncomingSame);
    }

    await this.assertIncomingSerialMatchesBike(dto.bikeId, incomingSerial);

    if (bike.userId !== rider.id) {
      apiBadRequest(SwapsCodes.userNotOnBike);
    }

    if (bike.ownerId == null) {
      apiBadRequest(SwapsCodes.bikeNoFleetOwner);
    }
    // Independent riders have no fleet; fleet riders / owners must match the bike's owner.
    if (rider.type === 'owner' || rider.ownerId != null) {
      await assertRiderBelongsToOwner(this.prisma, rider.id, bike.ownerId);
    }

    const card = await this.prisma.db.orm.public.NfcCard.first({ id: dto.cardId });
    if (!card) {
      throw new NotFoundException(`NFC card with id ${dto.cardId} not found`);
    }
    if (card.userId !== rider.id) {
      apiBadRequest(SwapsCodes.cardUserMismatch);
    }
    assertCardUsable(card);

    const maxIncomingSoc = getSwapMaxIncomingSoc();
    if (dto.incomingSoc > maxIncomingSoc) {
      apiBadRequest(SwapsCodes.incomingSocTooHigh);
    }

    const fullBatteryFee = getSwapFullBatteryFee();
    // Fails fast on a bad rate or SOC before any lock is taken; the response re-derives it from the swap.
    calculateSwapFeeAtAssign(dto.incomingSoc, fullBatteryFee);
    // Worst case = outgoing pack at 100%: rider must be able to pay it before we hand over a pack.
    const worstCaseFee = calculateSwapFeeFromSoc(dto.incomingSoc, 100, fullBatteryFee).fee;

    const assignedAt = new Date();

    const { swap, availableBattery, walletCurrency } = await this.prisma.db.transaction(async (tx) => {
      // Serialize concurrent assigns on the same bike.
      const lockedBike = await tx.orm.public.Bike.where({ id: bike.id }).forNoKeyUpdate().first();
      if (!lockedBike || lockedBike.currentBatteryId !== bike.currentBatteryId) {
        apiBadRequest(SwapsCodes.incomingSerialMismatch);
      }

      const bikeSwaps = await tx.orm.public.SwapTransaction.where({ bikeId: bike.id }).all();
      const riderSwaps = await tx.orm.public.SwapTransaction.where({ userId: rider.id }).all();
      if ([...bikeSwaps, ...riderSwaps].some((row) => isOpenSwapStatus(row.status))) {
        apiBadRequest(SwapsCodes.swapAlreadyInProgress);
      }

      const payerWallet = await resolvePayerWallet(tx, rider);
      if (toCents(payerWallet.balance) < toCents(worstCaseFee)) {
        apiBadRequest(SwapsCodes.insufficientBalanceForSwap, {
          params: { required: worstCaseFee, balance: Number(payerWallet.balance) },
        });
      }

      const shelfPack = await tx.orm.public.Battery.where({
        stationId: dto.stationId,
        status: 'available',
        serialNumber: outgoingSerial,
      })
        .forNoKeyUpdate()
        .first();

      if (!shelfPack) {
        apiBadRequest(SwapsCodes.batteryNotAvailableAtStation);
      }

      const created = await tx.orm.public.SwapTransaction.create({
        userId: rider.id,
        bikeId: bike.id,
        stationId: station.id,
        cardId: card.id,
        swapperId,
        oldBatteryId: bike.currentBatteryId,
        newBatteryId: shelfPack.id,
        status: 'assigned',
        paymentStatus: 'pending',
        fee: asNumeric(0),
        fullBatteryFee: asNumeric(fullBatteryFee),
        incomingSoc: dto.incomingSoc,
        walletBalanceAfter: asNumeric(payerWallet.balance),
        notes: dto.notes ?? 'Manual assignment',
        batteryPercentagePhotoUrl: '',
        ...(scopedKey ? { idempotencyKey: scopedKey } : {}),
        ...statusTimestampsForTransition('assigned', assignedAt),
      });

      await recordBatteryReading(tx, created.id, bike.currentBatteryId, 'in', dto.incomingSoc);

      // Reserved for this rider: `in_use` means it's assigned keeps it off the shelf until the swap completes or is cancelled.
      await tx.orm.public.Battery.where({ id: shelfPack.id }).update({
        status: 'in_use',
        stationId: dto.stationId,
      });

      await tx.orm.public.AuditLog.create({
        swapTransactionId: created.id,
        entityType: 'swap',
        entityId: created.id,
        actor: this.auditActor(actor),
        action: 'battery_assigned',
        details: `Battery ${shelfPack.serialNumber} assigned to user ${rider.id} at station ${station.code}`,
      });

      return { swap: created, availableBattery: shelfPack, walletCurrency: payerWallet.currency };
    });

    return toAssignResult(swap, station, availableBattery, walletCurrency);
  }

  async uploadBatteryPercentagePhoto(
    swapId: number,
    file: Express.Multer.File | undefined,
    outgoingSocRaw: unknown,
    actor: AuthenticatedUser,
  ): Promise<SwapBatteryPercentageResult> {
    if (!file) {
      apiBadRequest(UploadsCodes.photoRequired);
    }

    const outgoingSoc = parseOperatorSocPercent(outgoingSocRaw);

    const loaded = await this.getSwapScalarsOrThrow(swapId);
    this.assertStationScope(actor, loaded.stationId);

    if (loaded.status !== 'assigned') {
      apiBadRequest(SwapsCodes.swapPhotoInvalidState);
    }

    // Once the fee is finalized only an admin may re-do it (prevents quiet fee edits). A non-admin
    // resend with the same outgoing SOC is a retry of the step that already succeeded: replay it.
    const isRetry = (swap: { outgoingSoc: number | null }) =>
      swap.outgoingSoc != null && !actor.adminBypass && swap.outgoingSoc === outgoingSoc;
    if (loaded.outgoingSoc != null && !actor.adminBypass && !isRetry(loaded)) {
      apiBadRequest(SwapsCodes.feeLocked);
    }

    if (loaded.newBatteryId == null) {
      apiBadRequest(SwapsCodes.batteryNotAvailableAtStation);
    }

    const inReading = await this.prisma.db.orm.public.BatteryReading.where({
      swapTransactionId: swapId,
      direction: 'in',
    }).first();

    const incomingSoc = loaded.incomingSoc ?? inReading?.soc;
    if (incomingSoc == null) {
      apiBadRequest(SwapsCodes.swapFeeQuoteInvalid);
    }

    // Fee is derived from inputs frozen at assign (rate + incoming SOC), never from current env.
    const feeQuote = calculateSwapFeeFromSoc(
      incomingSoc,
      outgoingSoc,
      loaded.fullBatteryFee != null ? Number(loaded.fullBatteryFee) : undefined,
    );

    const toResult = (swap: SwapTransaction, currency: string): SwapBatteryPercentageResult => ({
      swap: toSwapOperateView(swap),
      feeQuote: {
        ...feeQuote,
        currency,
        feeFinalized: true as const,
      },
    });

    if (isRetry(loaded)) {
      const currency = await this.prisma.db.transaction(async (tx) => {
        const payer = await tx.orm.public.User.first({ id: loaded.userId });
        const wallet = payer ? await resolvePayerWallet(tx, payer) : null;
        if (!wallet) {
          apiBadRequest(SwapsCodes.riderWalletMissing);
        }
        return wallet.currency;
      });
      return toResult(loaded, currency);
    }

    const { path } = await this.uploadsService.saveSwapVerificationPhoto(file);

    const previous = loaded.batteryPercentagePhotoUrl;

    const { updated, currency, replayed } = await this.prisma.db.transaction(async (tx) => {
      const locked = await tx.orm.public.SwapTransaction.where({ id: swapId }).forNoKeyUpdate().first();
      if (!locked || locked.status !== 'assigned') {
        apiBadRequest(SwapsCodes.swapPhotoInvalidState);
      }
      if (locked.outgoingSoc != null && !actor.adminBypass && !isRetry(locked)) {
        apiBadRequest(SwapsCodes.feeLocked);
      }

      const payer = await tx.orm.public.User.first({ id: locked.userId });
      const wallet = payer ? await resolvePayerWallet(tx, payer) : null;
      if (!wallet) {
        apiBadRequest(SwapsCodes.riderWalletMissing);
      }

      // A concurrent duplicate won the lock first: keep its photo and fee.
      if (isRetry(locked)) {
        return { updated: locked, currency: wallet.currency, replayed: true };
      }

      const row = await tx.orm.public.SwapTransaction.where({ id: swapId }).update({
        batteryPercentagePhotoUrl: path,
        fee: asNumeric(feeQuote.fee),
        fullBatteryFee: asNumeric(feeQuote.fullBatteryFee),
        incomingSoc,
        outgoingSoc,
      });

      if (!row) {
        throw new NotFoundException(`Swap transaction with id ${swapId} not found`);
      }

      await recordBatteryReading(tx, swapId, locked.newBatteryId, 'out', outgoingSoc);

      await tx.orm.public.AuditLog.create({
        swapTransactionId: swapId,
        entityType: 'swap',
        entityId: swapId,
        actor: this.auditActor(actor),
        action: 'battery_percentage_photo_uploaded',
        details: `Verification photo and outgoing SOC ${outgoingSoc}% stored for swap ${swapId}; fee ${feeQuote.fee}`,
      });

      return { updated: row, currency: wallet.currency, replayed: false };
    });

    if (replayed) {
      this.uploadsService.deleteStoredImageUrlBestEffort(path);
    } else {
      this.uploadsService.replaceStoredImageUrl(previous, path);
    }

    return toResult(updated, currency);
  }

  async completeSwap(
    swapId: number,
    action: SwapCompleteAction,
    dto: CompleteSwapDto,
    actor: AuthenticatedUser,
    options: { skipStationScope?: boolean } = {},
  ): Promise<SwapOperateView> {
    if (!(SWAP_COMPLETE_ACTIONS as readonly string[]).includes(action)) {
      apiBadRequest(SwapsCodes.invalidAction);
    }
    const nextStatus: SwapStatus = action;

    const loaded = await this.getSwapScalarsOrThrow(swapId);
    if (!options.skipStationScope) {
      this.assertStationScope(actor, loaded.stationId);
    }

    if (dto.swapperId !== undefined) {
      if (!actor.adminBypass && dto.swapperId !== actor.sub) {
        apiBadRequest(SwapsCodes.operatorMismatch);
      }
      await requireSwapper(this.prisma, dto.swapperId);
    }

    return this.prisma.db.transaction(async (tx) => {
      // Row lock: concurrent completes on one swap serialize here, and the loser sees the new status.
      const swap = await tx.orm.public.SwapTransaction.where({ id: swapId }).forNoKeyUpdate().first();
      if (!swap) {
        throw new NotFoundException(`Swap transaction with id ${swapId} not found`);
      }

      // Retry of a step that already succeeded (e.g. response lost on a flaky network): replay the
      // result. Payment and custody already ran once under this same row lock, so nothing is redone.
      if (swap.status === nextStatus) {
        return toSwapOperateView(swap);
      }

      if (!canTransition(swap.status, nextStatus)) {
        apiBadRequest(SwapsCodes.invalidTransition, {
          params: { from: swap.status, to: nextStatus },
        });
      }

      let paymentPatch: Record<string, unknown> = {};

      if (action === 'completed') {
        if (!swap.batteryPercentagePhotoUrl?.trim()) {
          apiBadRequest(SwapsCodes.verificationPhotoRequired);
        }
        const outReading = await tx.orm.public.BatteryReading.where({
          swapTransactionId: swapId,
          direction: 'out',
        }).first();
        if (!outReading) {
          apiBadRequest(SwapsCodes.feeQuoteNotFinalized);
        }

        const payer = await tx.orm.public.User.first({ id: swap.userId });
        const wallet = payer ? await resolvePayerWallet(tx, payer) : null;
        if (!wallet) {
          apiBadRequest(SwapsCodes.riderWalletMissing);
        }

        const fee = Number(swap.fee);
        if (fee > 0) {
          const { ledgerTransaction, walletBalanceAfter } = await this.ledger.captureSwapFeeInTx(tx, {
            walletId: wallet.id,
            amount: fee,
            swapTransactionId: swapId,
            actorUserId: actor.sub,
          });
          paymentPatch = {
            paymentStatus: 'captured',
            paymentReference: `LTX-${ledgerTransaction.id}`,
            walletBalanceAfter: asNumeric(walletBalanceAfter),
          };
        } else {
          const refreshed = await tx.orm.public.Wallet.first({ id: wallet.id });
          paymentPatch = {
            paymentStatus: 'captured',
            paymentReference: `NOFEE-${swapId}`,
            walletBalanceAfter: asNumeric(refreshed?.balance ?? wallet.balance),
          };
        }
      }

      const updatedSwap = await tx.orm.public.SwapTransaction.where({ id: swapId }).update({
        status: nextStatus,
        ...paymentPatch,
        ...(dto.swapperId !== undefined ? { swapperId: dto.swapperId } : {}),
        ...statusTimestampsForTransition(nextStatus),
      });

      if (!updatedSwap) {
        throw new NotFoundException(`Swap transaction with id ${swapId} not found`);
      }

      await tx.orm.public.AuditLog.create({
        swapTransactionId: swapId,
        entityType: 'swap',
        entityId: swapId,
        actor: this.auditActor(actor),
        action,
        details: `Swap ${swapId} moved from ${swap.status} to ${nextStatus}`,
      });

      if (action === 'completed') {
        await this.transferCustody(tx, updatedSwap);
      } else {
        await this.releaseIssuedBattery(tx, updatedSwap);
      }

      return toSwapOperateView(updatedSwap);
    });
  }

  /**
   * Reverses a captured swap fee back to the payer wallet (ledger `swap_refund`) and marks the swap
   * `reversed`. Physical battery custody is not changed by a refund.
   */
  async refundSwap(swapId: number, actor: AuthenticatedUser, reason?: string): Promise<SwapOperateView> {
    return this.prisma.db.transaction(async (tx) => {
      const swap = await tx.orm.public.SwapTransaction.where({ id: swapId }).forNoKeyUpdate().first();
      if (!swap) {
        throw new NotFoundException(`Swap transaction with id ${swapId} not found`);
      }

      if (
        !canTransition(swap.status, 'reversed') ||
        swap.paymentStatus !== 'captured' ||
        !(Number(swap.fee) > 0)
      ) {
        apiBadRequest(SwapsCodes.notRefundable);
      }

      const { ledgerTransaction, walletBalanceAfter } = await this.ledger.refundSwapFeeInTx(tx, {
        swapTransactionId: swapId,
        actorUserId: actor.sub,
        reason,
      });

      const updated = await tx.orm.public.SwapTransaction.where({ id: swapId }).update({
        status: 'reversed',
        paymentStatus: 'reversed',
        paymentReference: `LTX-${ledgerTransaction.id}`,
        walletBalanceAfter: asNumeric(walletBalanceAfter),
      });

      if (!updated) {
        throw new NotFoundException(`Swap transaction with id ${swapId} not found`);
      }

      await tx.orm.public.AuditLog.create({
        swapTransactionId: swapId,
        entityType: 'swap',
        entityId: swapId,
        actor: this.auditActor(actor),
        action: 'refunded',
        details: reason ?? `Swap ${swapId} fee refunded`,
      });

      return toSwapOperateView(updated);
    });
  }

  private async transferCustody(tx: LedgerTx, swap: SwapTransaction) {
    if (swap.oldBatteryId != null && swap.oldBatteryId === swap.newBatteryId) {
      apiBadRequest(SwapsCodes.sameBatteryReturnIssue);
    }

    const bike = await tx.orm.public.Bike.where({ id: swap.bikeId }).forNoKeyUpdate().first();
    if (!bike || bike.currentBatteryId !== swap.oldBatteryId) {
      apiBadRequest(SwapsCodes.invalidTransition);
    }

    if (swap.newBatteryId != null) {
      const otherBike = await tx.orm.public.Bike.where({
        currentBatteryId: swap.newBatteryId,
      }).first();

      if (otherBike && otherBike.id !== swap.bikeId) {
        apiBadRequest(SwapsCodes.batteryOnAnotherBike);
      }

      // Free the old pack's slot first: Bike.currentBatteryId is unique.
      await tx.orm.public.Bike.where({ id: swap.bikeId }).update({
        currentBatteryId: swap.newBatteryId,
      });

      const issued = await tx.orm.public.Battery.first({ id: swap.newBatteryId });
      await tx.orm.public.Battery.where({ id: swap.newBatteryId }).update({
        stationId: null,
        status: 'in_use',
        ...(swap.outgoingSoc != null ? { soc: swap.outgoingSoc } : {}),
        cycleCount: (issued?.cycleCount ?? 0) + 1,
      });
    } else if (swap.oldBatteryId != null) {
      await tx.orm.public.Bike.where({ id: swap.bikeId }).update({
        currentBatteryId: null,
      });
    }

    if (swap.oldBatteryId != null) {
      const returned = await tx.orm.public.Battery.first({ id: swap.oldBatteryId });
      const returnedSoc = swap.incomingSoc ?? returned?.soc ?? 0;
      await tx.orm.public.Battery.where({ id: swap.oldBatteryId }).update({
        stationId: swap.stationId,
        soc: returnedSoc,
        status: batteryStatusAtStation(returnedSoc),
      });
    }
  }

  private async releaseIssuedBattery(tx: LedgerTx, swap: SwapCustody) {
    if (swap.newBatteryId == null) {
      return;
    }

    const pack = await tx.orm.public.Battery.first({ id: swap.newBatteryId });
    const soc = pack?.soc ?? 100;

    await tx.orm.public.Battery.where({ id: swap.newBatteryId }).update({
      stationId: swap.stationId,
      status: batteryStatusAtStation(soc),
    });
  }
}
