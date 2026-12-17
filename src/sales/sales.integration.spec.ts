import '../load-env.js';
import { HttpException } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { BatteriesService } from '../batteries/batteries.service.js';
import { BikesService } from '../bikes/bikes.service.js';
import { DEFAULT_CURRENCY } from '../config/default-currency.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { signedDeltaForLine } from '../ledger/ledger-balance.js';
import { LedgerService } from '../ledger/ledger.service.js';
import { BIKE_SALES_ACCOUNT_CODE } from '../ledger/ledger.types.js';
import { centsToNumeric, toCents } from '../ledger/money.js';
import { ensureReceiptSequence, ensureSystemLedgerAccounts } from '../ledger/system-accounts.js';
import { db } from '../prisma/db.js';
import { PrismaService } from '../prisma.service.js';
import { SALE_NUMBER_SEQUENCE } from '../receipts/receipt-sequence.js';
import type { UploadsService } from '../uploads/uploads.service.js';
import { SalesService } from './sales.service.js';

const errorCode = async (promise: Promise<unknown>) => {
  try {
    await promise;
    return null;
  } catch (error) {
    return ((error as HttpException).getResponse() as { code?: string }).code ?? (error as Error).message;
  }
};

/**
 * Real Postgres (DATABASE_URL). Creates its own warehouse, owners, users and stock, and removes
 * everything it made afterwards, including the revenue balances and sale-number counter it moved.
 */
describe.sequential('SalesService (integration)', { timeout: 120_000 }, () => {
  const prisma = { db } as PrismaService;
  const ledger = new LedgerService(prisma);
  const bikes = new BikesService(prisma, {} as UploadsService);
  const batteries = new BatteriesService(prisma);
  const inventory = new InventoryService(prisma, bikes, batteries, {} as UploadsService);
  const sales = new SalesService(prisma, ledger, inventory);

  const ref = `s${Date.now()}`;
  let seq = 0;
  const uniq = (label: string) => `${ref}-${label}-${++seq}`;

  const created = {
    users: [] as number[],
    owners: [] as number[],
    bikes: [] as number[],
    batteries: [] as number[],
    sales: [] as number[],
  };
  let warehouseId: number;
  let roleId: number;
  let salesCtx: ReadScopeContext;
  let saleSequenceBefore = { year: 0, lastValue: 0 };

  const ctxFor = (user: { id: number; username: string; type: string }): ReadScopeContext => ({
    user: { sub: user.id, username: user.username, type: user.type, roleId, stationId: null, adminBypass: false } as AuthenticatedUser,
    isAdminBypass: false,
  });

  async function mkUser(type: 'sales_manager' | 'owner' | 'rider', extra: Record<string, unknown> = {}) {
    const name = uniq(type);
    const user = await db.orm.public.User.create({
      username: name,
      firstName: type,
      lastName: 't',
      email: `${name}@example.com`,
      type,
      roleId,
      isActive: true,
      ...extra,
    });
    created.users.push(user.id);
    return user;
  }

  /** A buyer with a portal account (so they can ride) and a fleet wallet holding `walletBalance`. */
  async function mkBuyer(walletBalance = 0) {
    const portal = await mkUser('owner');
    const owner = await db.orm.public.Owner.create({ name: uniq('owner'), status: 'active', userId: portal.id });
    created.owners.push(owner.id);
    const wallet = await db.orm.public.Wallet.create({
      ownerId: owner.id,
      balance: centsToNumeric(toCents(walletBalance)),
      currency: DEFAULT_CURRENCY,
    });
    return { owner, portal, wallet };
  }

  async function stockBike() {
    const item = await inventory.receiveBike(
      { warehouseId, plateNumber: uniq('plate'), chassisNumber: uniq('vin'), model: 'e-moto' },
      salesCtx.user.sub,
    );
    created.bikes.push(item.bikeId!);
    return item;
  }

  async function stockBattery() {
    const item = await inventory.receiveBattery({ warehouseId, serialNumber: uniq('pack'), model: '72V' }, salesCtx.user.sub);
    created.batteries.push(item.batteryId!);
    return item;
  }

  async function sell(data: Parameters<SalesService['create']>[0]) {
    const sale = await sales.create(data, salesCtx);
    if (!created.sales.includes(sale.id)) {
      created.sales.push(sale.id);
    }
    return sale;
  }

  const walletBalance = async (id: number) => Number((await db.orm.public.Wallet.first({ id }))!.balance);
  const bikeSalesBalance = async () =>
    Number((await db.orm.public.RevenueAccount.first({ code: BIKE_SALES_ACCOUNT_CODE }))!.balance);

  beforeAll(async () => {
    await db.connect({ url: process.env['DATABASE_URL']! });
    await ensureSystemLedgerAccounts(db);
    await ensureReceiptSequence(db);
    const saleSequence = (await db.orm.public.ReceiptSequence.first({ id: SALE_NUMBER_SEQUENCE.id }))!;
    saleSequenceBefore = { year: saleSequence.year, lastValue: saleSequence.lastValue };
    roleId = (await db.orm.public.Role.orderBy((r) => r.id.asc()).first())!.id;
    warehouseId = (await db.orm.public.Warehouse.create({ code: uniq('wh'), name: 'sales test' })).id;
    const manager = await mkUser('sales_manager');
    salesCtx = ctxFor(manager);
  });

  afterAll(async () => {
    await db.transaction(async (tx) => {
      const payments = created.sales.length
        ? await tx.orm.public.SalePayment.where((row) => row.saleId.in(created.sales)).all()
        : [];
      const ledgerIds = payments.map((p) => p.ledgerTransactionId);
      const lines = ledgerIds.length
        ? await tx.orm.public.LedgerLine.where((row) => row.transactionId.in(ledgerIds)).all()
        : [];

      // Undo what these postings did to shared system accounts (wallets are deleted below).
      const revenueDelta = new Map<number, number>();
      for (const line of lines) {
        if (line.revenueAccountId != null) {
          const delta = toCents(signedDeltaForLine('revenue', line.direction, Number(line.amount)));
          revenueDelta.set(line.revenueAccountId, (revenueDelta.get(line.revenueAccountId) ?? 0) + delta);
        }
      }
      for (const [id, delta] of revenueDelta) {
        const account = (await tx.orm.public.RevenueAccount.where({ id }).forNoKeyUpdate().first())!;
        await tx.orm.public.RevenueAccount.where({ id }).update({
          balance: centsToNumeric(toCents(account.balance) - delta),
        });
      }

      if (payments.length) {
        await tx.orm.public.SalePayment.where((row) => row.saleId.in(created.sales)).deleteAll();
        await tx.orm.public.LedgerLine.where((row) => row.transactionId.in(ledgerIds)).deleteAll();
        await tx.orm.public.LedgerTransaction.where((row) => row.id.in(ledgerIds)).deleteAll();
      }
      if (created.bikes.length) {
        await tx.orm.public.InventoryMovement.where((row) => row.bikeId.in(created.bikes)).deleteAll();
        await tx.orm.public.InventoryItem.where((row) => row.bikeId.in(created.bikes)).deleteAll();
      }
      if (created.batteries.length) {
        await tx.orm.public.InventoryMovement.where((row) => row.batteryId.in(created.batteries)).deleteAll();
        await tx.orm.public.InventoryItem.where((row) => row.batteryId.in(created.batteries)).deleteAll();
      }
      await tx.orm.public.InventoryMovement.where({ warehouseId }).deleteAll();
      if (created.sales.length) {
        await tx.orm.public.Sale.where((row) => row.id.in(created.sales)).deleteAll();
      }
      if (created.bikes.length) {
        await tx.orm.public.Bike.where((row) => row.id.in(created.bikes)).deleteAll();
      }
      if (created.batteries.length) {
        await tx.orm.public.Battery.where((row) => row.id.in(created.batteries)).deleteAll();
      }
      // Owner.userId -> User and User.ownerId -> Owner point at each other: unlink fleet riders first.
      if (created.users.length) {
        await tx.orm.public.User.where((row) => row.id.in(created.users)).updateAll({ ownerId: null });
      }
      if (created.owners.length) {
        await tx.orm.public.Wallet.where((row) => row.ownerId.in(created.owners)).deleteAll();
        await tx.orm.public.Owner.where((row) => row.id.in(created.owners)).deleteAll();
      }
      if (created.users.length) {
        await tx.orm.public.User.where((row) => row.id.in(created.users)).deleteAll();
      }
      await tx.orm.public.Warehouse.where({ id: warehouseId }).delete();
      await tx.orm.public.ReceiptSequence.where({ id: SALE_NUMBER_SEQUENCE.id }).update({
        year: saleSequenceBefore.year,
        lastValue: saleSequenceBefore.lastValue,
      });
    });
  });

  it('lease-to-own: deposit, handover to an owner who rides, then instalments until paid off', async () => {
    const { owner, portal } = await mkBuyer();
    const bikeItem = await stockBike();
    const packItem = await stockBattery();
    const revenueBefore = await bikeSalesBalance();

    const sale = await sell({
      ownerId: owner.id,
      bikeId: bikeItem.bikeId!,
      paymentPlan: 'instalment',
      listPrice: 1200,
      discountAmount: 100,
      depositAmount: 300,
      instalmentAmount: 200,
      instalmentFrequency: 'weekly',
      instalmentCount: 4,
      firstDueDate: new Date('2027-02-01T00:00:00Z'),
      riderUserId: portal.id,
      warrantyMonths: 12,
    });
    expect(sale).toMatchObject({ status: 'reserved', totalPrice: '1100.00', buyerRides: true });
    expect(sale.saleNumber).toMatch(/^SL-\d{4}-\d{6}$/);
    expect(sale.schedule).toHaveLength(4);

    // No handover before the deposit is in.
    expect(await errorCode(sales.handover(sale.id, { batteryId: packItem.batteryId! }, salesCtx))).toBe(
      'sales.handoverPaymentShort',
    );

    await sales.recordPayment(sale.id, { amount: 300, method: 'mobile_money', reference: uniq('momo') }, salesCtx);
    const delivered = await sales.handover(sale.id, { batteryId: packItem.batteryId! }, salesCtx);

    expect(delivered).toMatchObject({ status: 'delivered', amountPaid: '300.00', riderUserId: portal.id });
    expect(delivered.warrantyEndsAt).not.toBeNull();
    const bike = (await db.orm.public.Bike.first({ id: bikeItem.bikeId! }))!;
    expect(bike).toMatchObject({ ownerId: owner.id, userId: portal.id, currentBatteryId: packItem.batteryId, status: 'active' });
    expect(await db.orm.public.InventoryItem.first({ bikeId: bike.id })).toBeNull();
    expect(delivered.movements.find((m) => m.kind === 'issue_to_owner')).toMatchObject({ bikeId: bike.id, saleId: sale.id });
    // Owner riding their own bike becomes an owner-operator (swaps bill the fleet wallet).
    expect((await db.orm.public.Owner.first({ id: owner.id }))!.isRider).toBe(true);

    expect(await errorCode(sales.recordPayment(sale.id, { amount: 800, method: 'cash' }, salesCtx))).toBe(
      'ledger.salePaymentReferenceRequired',
    );
    expect(await errorCode(sales.recordPayment(sale.id, { amount: 900, method: 'cash', reference: uniq('rcpt') }, salesCtx))).toBe(
      'sales.paymentExceedsBalance',
    );
    const paidOff = await sales.recordPayment(sale.id, { amount: 800, method: 'cash', reference: uniq('rcpt') }, salesCtx);
    expect(paidOff).toMatchObject({ status: 'paid_off', amountPaid: '1100.00' });
    expect(paidOff.arrears).toMatchObject({ balance: '0.00', overdueAmount: '0.00' });
    expect(toCents(await bikeSalesBalance()) - toCents(revenueBefore)).toBe(110_000);
  });

  it('full payment from the owner wallet goes straight to paid_off at handover, with a fleet rider', async () => {
    const { owner, wallet } = await mkBuyer(1000);
    const rider = await mkUser('rider', { ownerId: owner.id });
    const bikeItem = await stockBike();
    const packItem = await stockBattery();

    const sale = await sell({ ownerId: owner.id, bikeId: bikeItem.bikeId!, paymentPlan: 'full', listPrice: 900 });
    expect(await errorCode(sales.recordPayment(sale.id, { amount: 900, method: 'bank_transfer' }, salesCtx))).toBe(
      'ledger.salePaymentReferenceRequired',
    );
    await sales.recordPayment(sale.id, { amount: 900, method: 'wallet' }, salesCtx);
    expect(await walletBalance(wallet.id)).toBe(100);

    const done = await sales.handover(sale.id, { batteryId: packItem.batteryId!, riderUserId: rider.id }, salesCtx);
    expect(done).toMatchObject({ status: 'paid_off', buyerRides: false, riderUserId: rider.id });
    expect((await db.orm.public.Owner.first({ id: owner.id }))!.isRider).toBe(false);
  });

  it('holds the bike: no second sale, no direct issue or owner assignment outside the sale', async () => {
    const { owner } = await mkBuyer();
    const bikeItem = await stockBike();
    const sale = await sell({ ownerId: owner.id, bikeId: bikeItem.bikeId!, paymentPlan: 'full', listPrice: 500 });

    expect(
      await errorCode(sell({ ownerId: owner.id, bikeId: bikeItem.bikeId!, paymentPlan: 'full', listPrice: 500 })),
    ).toBe('sales.bikeAlreadyHeld');
    expect(
      await errorCode(inventory.issueBike(bikeItem.id, { ownerId: owner.id, batteryId: 1 }, { ...salesCtx, isAdminBypass: true })),
    ).toBe('inventory.bikeIssueRequiresSale');
    expect(
      await errorCode(bikes.update(bikeItem.bikeId!, { ownerId: owner.id }, { ...salesCtx, isAdminBypass: true })),
    ).toBe('inventory.bikeIssueRequiresSale');
    expect(await errorCode(inventory.remove(bikeItem.id, salesCtx))).toBe('inventory.bikeHasSales');
    expect((await db.orm.public.Bike.first({ id: bikeItem.bikeId! }))!.ownerId).toBeNull();
    expect(sale.status).toBe('reserved');
  });

  it('cancel with refund reverses every payment and frees the bike for another sale', async () => {
    const { owner, wallet } = await mkBuyer(200);
    const bikeItem = await stockBike();
    const revenueBefore = await bikeSalesBalance();
    const sale = await sell({
      ownerId: owner.id,
      bikeId: bikeItem.bikeId!,
      paymentPlan: 'instalment',
      listPrice: 1000,
      depositAmount: 250,
      instalmentAmount: 250,
      instalmentFrequency: 'monthly',
      instalmentCount: 3,
      firstDueDate: new Date('2027-03-01T00:00:00Z'),
    });
    await sales.recordPayment(sale.id, { amount: 100, method: 'cash', reference: uniq('rcpt') }, salesCtx);
    await sales.recordPayment(sale.id, { amount: 150, method: 'wallet' }, salesCtx);

    const cancelled = await sales.cancel(sale.id, { reason: 'buyer withdrew', refund: true }, salesCtx);
    expect(cancelled).toMatchObject({ status: 'cancelled', amountPaid: '0.00', cancelReason: 'buyer withdrew' });
    expect(cancelled.payments.filter((p) => p.kind === 'refund')).toHaveLength(2);
    expect(await walletBalance(wallet.id)).toBe(200);
    expect(await bikeSalesBalance()).toBe(revenueBefore);
    expect(await errorCode(sales.handover(sale.id, { batteryId: 1 }, salesCtx))).toBe('sales.invalidStatusTransition');

    const resold = await sell({ ownerId: owner.id, bikeId: bikeItem.bikeId!, paymentPlan: 'full', listPrice: 950 });
    expect(resold.status).toBe('reserved');
  });

  it('idempotency keys replay a retried create and payment instead of doubling them', async () => {
    const { owner } = await mkBuyer();
    const bikeItem = await stockBike();
    const body = { ownerId: owner.id, bikeId: bikeItem.bikeId!, paymentPlan: 'full' as const, listPrice: 700, idempotencyKey: 'k1' };
    const first = await sell(body);
    const retry = await sell(body);
    expect(retry.id).toBe(first.id);

    const pay = { amount: 200, method: 'cash' as const, reference: uniq('rcpt'), idempotencyKey: 'p1' };
    await sales.recordPayment(first.id, pay, salesCtx);
    const again = await sales.recordPayment(first.id, pay, salesCtx);
    expect(again.amountPaid).toBe('200.00');
    expect(again.payments).toHaveLength(1);
    expect(await errorCode(sales.recordPayment(first.id, { ...pay, amount: 300 }, salesCtx))).toBe(
      'sales.idempotencyKeyReused',
    );
  });

  it('an owner portal user only sees sales made to their own fleet', async () => {
    const mine = await mkBuyer();
    const theirs = await mkBuyer();
    const myBike = await stockBike();
    const theirBike = await stockBike();
    const mySale = await sell({ ownerId: mine.owner.id, bikeId: myBike.bikeId!, paymentPlan: 'full', listPrice: 600 });
    const theirSale = await sell({ ownerId: theirs.owner.id, bikeId: theirBike.bikeId!, paymentPlan: 'full', listPrice: 600 });

    const ownerCtx = ctxFor(mine.portal);
    const page = await sales.findAll(ownerCtx, {}, null);
    expect(page.items.map((s) => s.id)).toEqual([mySale.id]);
    expect(await errorCode(sales.findOne(theirSale.id, ownerCtx))).toBe('You may not read this resource');
  });
});
