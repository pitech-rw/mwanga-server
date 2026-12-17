import '../load-env.js';
import type { HttpException } from '@nestjs/common';
import { beforeAll, describe, expect, it } from 'vitest';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { BatteriesService } from '../batteries/batteries.service.js';
import { BikesService } from '../bikes/bikes.service.js';
import { DEFAULT_CURRENCY } from '../config/default-currency.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { LedgerService } from '../ledger/ledger.service.js';
import { ensureReceiptSequence, ensureSystemLedgerAccounts } from '../ledger/system-accounts.js';
import { db } from '../prisma/db.js';
import { PrismaService } from '../prisma.service.js';
import { ReceiptsService } from '../receipts/receipts.service.js';
import { SalesService } from '../sales/sales.service.js';
import type { UploadsService } from '../uploads/uploads.service.js';
import { TransactionLookupService } from './transaction-lookup.service.js';

/** Real Postgres (DATABASE_URL). Everything is made through the real services; rows are left behind. */
describe.sequential('Transaction lookup (integration)', { timeout: 120_000 }, () => {
  const prisma = { db } as PrismaService;
  const ledger = new LedgerService(prisma);
  const receipts = new ReceiptsService(prisma, ledger);
  const bikes = new BikesService(prisma, {} as UploadsService);
  const batteries = new BatteriesService(prisma);
  const inventory = new InventoryService(prisma, bikes, batteries, {} as UploadsService);
  const sales = new SalesService(prisma, ledger, inventory);
  const lookup = new TransactionLookupService(prisma);

  const ref = `lk${Date.now()}`;
  let seq = 0;
  const uniq = (label: string) => `${ref}-${label}-${++seq}`;
  let roleId: number;
  let companyAccountId: number;
  let warehouseId: number;
  let salesCtx: ReadScopeContext;

  const mkUser = (type: 'rider' | 'agent' | 'owner' | 'sales_manager') => {
    const n = uniq(type);
    return db.orm.public.User.create({
      username: n,
      firstName: 'Lookup',
      lastName: type,
      email: `${n}@example.com`,
      phone: `+${Date.now()}${++seq}`,
      type,
      roleId,
      isActive: true,
    });
  };

  async function agentWith(float: number) {
    const user = await mkUser('agent');
    const agent = await db.orm.public.Agent.create({ name: uniq('Agent'), phone: '+250788000222', status: 'active', userId: user.id });
    const wallet = await db.orm.public.Wallet.create({ agentId: agent.id, balance: '0.00', currency: DEFAULT_CURRENCY });
    await db.transaction((tx) =>
      ledger.creditFloatInTx(tx, { walletId: wallet.id, companyAccountId, amount: float, externalReference: uniq('fund') }),
    );
    return { user, agent, wallet };
  }

  async function riderWallet() {
    const user = await mkUser('rider');
    return { user, wallet: await db.orm.public.Wallet.create({ userId: user.id, balance: '0.00', currency: DEFAULT_CURRENCY }) };
  }

  async function swapRow(userId: number) {
    const n = uniq('swap');
    const bike = await db.orm.public.Bike.create({ plateNumber: n, serialNumber: n, model: 'm' });
    const station = await db.orm.public.Station.create({ code: n, name: `Station ${n}` });
    const card = await db.orm.public.NfcCard.create({ token: n, serialNumber: n, type: 'x' });
    return db.orm.public.SwapTransaction.create({ userId, bikeId: bike.id, stationId: station.id, cardId: card.id, status: 'assigned' });
  }

  const errorOf = async (promise: Promise<unknown>) => {
    try {
      await promise;
      return null;
    } catch (error) {
      return { status: (error as HttpException).getStatus(), body: (error as HttpException).getResponse() };
    }
  };

  beforeAll(async () => {
    await db.connect({ url: process.env['DATABASE_URL']! });
    await ensureSystemLedgerAccounts(db);
    await ensureReceiptSequence(db);
    roleId = (await db.orm.public.Role.orderBy((r) => r.id.asc()).first())!.id;
    companyAccountId = (
      await db.orm.public.CompanyAccount.create({
        name: 'lookup co',
        accountNumber: uniq('co'),
        currency: DEFAULT_CURRENCY,
        balance: '100000.00',
      })
    ).id;
    warehouseId = (await db.orm.public.Warehouse.create({ code: uniq('wh'), name: 'lookup test' })).id;
    const manager = await mkUser('sales_manager');
    salesCtx = {
      user: { sub: manager.id, username: manager.username, type: manager.type, roleId, stationId: null, adminBypass: false } as AuthenticatedUser,
      isAdminBypass: false,
    };
  });

  it('finds a top-up by its receipt number in any case and by its ledger reference, with what followed', async () => {
    const a = await agentWith(100);
    const r = await riderWallet();
    const res = await receipts.topUpWithReceipt({
      actorUserId: a.user.id,
      agentId: a.agent.id,
      agentName: a.agent.name,
      agentWalletId: a.wallet.id,
      targetWalletId: r.wallet.id,
      amount: 10,
    });
    const receiptNumber = res.receipt!.receiptNumber;

    const swap = await swapRow(r.user.id);
    const { ledgerTransaction: fee } = await db.transaction((tx) =>
      ledger.captureSwapFeeInTx(tx, { walletId: r.wallet.id, amount: 2.5, swapTransactionId: swap.id }),
    );

    const found = await lookup.lookup(receiptNumber);
    expect(found).toMatchObject({ kind: 'topUp', matchedBy: 'receiptNumber' });
    if (found.kind !== 'topUp') throw new Error('expected a top-up');
    expect(found.topUp).toMatchObject({
      receiptNumber,
      reprintCount: 0,
      amounts: { cashCollected: 10, walletCredit: 10, discountAmount: 0 },
      agent: { id: a.agent.id, name: a.agent.name, phone: '+250788000222', status: 'active' },
      customer: { kind: 'rider', id: r.user.id, name: 'Lookup rider', phone: r.user.phone },
      wallet: { id: r.wallet.id, balanceBefore: 0, balanceAfter: 10, currentBalance: 7.5 },
      transaction: { reference: res.transaction.reference, externalReference: receiptNumber, kind: 'agent_topup', reversedBy: null },
    });
    expect(found.topUp.walletActivityAfter).toEqual({
      rows: [expect.objectContaining({ reference: fee.reference, kind: 'swap_fee', amount: -2.5 })],
      truncated: false,
    });

    const lower = await lookup.lookup(` ${receiptNumber.toLowerCase()} `);
    expect(lower).toMatchObject({ kind: 'topUp', matchedBy: 'receiptNumber', topUp: { receiptNumber } });

    const byReference = await lookup.lookup(res.transaction.reference.toLowerCase());
    expect(byReference).toMatchObject({ kind: 'topUp', matchedBy: 'ledgerReference', topUp: { receiptNumber } });
  });

  it('finds a float credit by its mobile money reference, with the wallet holder', async () => {
    const a = await agentWith(5);
    const momoRef = uniq('MoMo');
    await db.transaction((tx) =>
      ledger.creditFloatInTx(tx, {
        walletId: a.wallet.id,
        companyAccountId,
        amount: 20,
        fundingMethod: 'mobile_money',
        externalReference: momoRef,
        payerPhone: '250788123456',
      }),
    );

    const found = await lookup.lookup(momoRef);
    expect(found).toMatchObject({
      kind: 'ledger',
      matchedBy: 'externalReference',
      ledger: {
        transaction: { kind: 'float_topup', externalReference: momoRef, fundingMethod: 'mobile_money', payerPhone: '250788123456' },
        wallets: [{ walletId: a.wallet.id, kind: 'agent', holderId: a.agent.id, name: a.agent.name }],
        swap: null,
      },
    });
  });

  it('shows a swap fee with its swap, and links it with its refund both ways', async () => {
    const r = await riderWallet();
    await db.orm.public.Wallet.where({ id: r.wallet.id }).update({ balance: '30.00' });
    const swap = await swapRow(r.user.id);
    const { ledgerTransaction: fee } = await db.transaction((tx) =>
      ledger.captureSwapFeeInTx(tx, { walletId: r.wallet.id, amount: 4, swapTransactionId: swap.id }),
    );

    const before = await lookup.lookup(fee.reference);
    expect(before).toMatchObject({
      kind: 'ledger',
      matchedBy: 'ledgerReference',
      ledger: {
        transaction: { kind: 'swap_fee', reversedBy: null },
        swap: { id: swap.id, fee: 0, rider: { id: r.user.id, name: 'Lookup rider' }, station: { id: swap.stationId } },
      },
    });

    const { ledgerTransaction: refund } = await db.transaction((tx) =>
      ledger.refundSwapFeeInTx(tx, { swapTransactionId: swap.id, actorUserId: r.user.id }),
    );
    expect(await lookup.lookup(fee.reference)).toMatchObject({ ledger: { transaction: { reversedBy: refund.reference } } });
    expect(await lookup.lookup(refund.reference)).toMatchObject({
      ledger: { transaction: { kind: 'swap_refund', reverses: fee.reference, reversesTransactionId: fee.id } },
    });
  });

  it('finds a sale by its number, and by the reference of one of its payments', async () => {
    const portal = await mkUser('owner');
    const owner = await db.orm.public.Owner.create({ name: uniq('Buyer'), status: 'active', userId: portal.id });
    await db.orm.public.Wallet.create({ ownerId: owner.id, balance: '0.00', currency: DEFAULT_CURRENCY });
    const bikeItem = await inventory.receiveBike(
      { warehouseId, plateNumber: uniq('plate'), chassisNumber: uniq('vin'), model: 'e-moto' },
      salesCtx.user.sub,
    );
    const sale = await sales.create({ ownerId: owner.id, bikeId: bikeItem.bikeId!, paymentPlan: 'full', listPrice: 500 }, salesCtx);
    const receiptRef = uniq('rcpt');
    await sales.recordPayment(sale.id, { amount: 200, method: 'cash', reference: receiptRef }, salesCtx);

    expect(await lookup.lookup(sale.saleNumber.toLowerCase())).toMatchObject({
      kind: 'sale',
      matchedBy: 'saleNumber',
      sale: { id: sale.id, saleNumber: sale.saleNumber, status: 'reserved', totalPrice: 500, amountPaid: 200, owner: { id: owner.id }, payment: null },
    });
    expect(await lookup.lookup(receiptRef)).toMatchObject({
      kind: 'sale',
      matchedBy: 'externalReference',
      sale: { id: sale.id, payment: { kind: 'payment', method: 'cash', amount: 200, reference: receiptRef } },
    });
  });

  it('answers 404 lookup.notFound when nothing has the number', async () => {
    expect(await errorOf(lookup.lookup('TU-1999-999999'))).toEqual({
      status: 404,
      body: expect.objectContaining({ code: 'lookup.notFound', params: { q: 'TU-1999-999999' } }),
    });
  });
});
