import '../load-env.js';
import { ConflictException, HttpException } from '@nestjs/common';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_CURRENCY } from '../config/default-currency.js';
import { db } from '../prisma/db.js';
import { LedgerService } from '../ledger/ledger.service.js';
import { toCents } from '../ledger/money.js';
import { ensureReceiptSequence, ensureSystemLedgerAccounts } from '../ledger/system-accounts.js';
import { PrismaService } from '../prisma.service.js';
import { ReconciliationService } from '../reconciliation/reconciliation.service.js';
import { ReceiptsService } from './receipts.service.js';

/** Real Postgres (DATABASE_URL). Everything is created through the real services, so reconciliation must be clean. */
describe.sequential('Top-up receipts & reconciliation (integration)', { timeout: 120_000 }, () => {
  const prisma = { db } as PrismaService;
  const ledger = new LedgerService(prisma);
  const receipts = new ReceiptsService(prisma, ledger);
  const recon = new ReconciliationService(prisma);
  const ref = `r${Date.now()}`;
  let seq = 0;
  const uniq = (label: string) => `${ref}-${label}-${++seq}`;
  let roleId: number;
  let companyAccountId: number;

  beforeAll(async () => {
    await db.connect({ url: process.env['DATABASE_URL']! });
    await ensureSystemLedgerAccounts(db);
    await ensureReceiptSequence(db);
    roleId = (await db.orm.public.Role.orderBy((r) => r.id.asc()).first())!.id;
    companyAccountId = (
      await db.orm.public.CompanyAccount.create({
        name: 'rcpt co',
        accountNumber: uniq('co'),
        currency: DEFAULT_CURRENCY,
        balance: '100000.00',
      })
    ).id;
  });

  const mkUser = (type: 'rider' | 'agent' | 'owner') => {
    const n = uniq(type);
    return db.orm.public.User.create({
      username: n,
      firstName: type,
      lastName: 'T',
      email: `${n}@example.com`,
      phone: `+${Date.now()}${++seq}`,
      type,
      roleId,
      isActive: true,
    });
  };

  async function agentWith(float: number) {
    const user = await mkUser('agent');
    const agent = await db.orm.public.Agent.create({ name: 'Agent A', status: 'active', userId: user.id });
    const wallet = await db.orm.public.Wallet.create({ agentId: agent.id, balance: '0.00', currency: DEFAULT_CURRENCY });
    await db.transaction((tx) =>
      ledger.creditFloatInTx(tx, { walletId: wallet.id, companyAccountId, amount: float, externalReference: uniq('fund') }),
    );
    return { user, agent, wallet };
  }
  const riderWallet = async () => {
    const user = await mkUser('rider');
    return {
      user,
      wallet: await db.orm.public.Wallet.create({ userId: user.id, balance: '0.00', currency: DEFAULT_CURRENCY }),
    };
  };
  const params = (a: Awaited<ReturnType<typeof agentWith>>, targetWalletId: number, amount: number, extra = {}) => ({
    actorUserId: a.user.id,
    agentId: a.agent.id,
    agentName: a.agent.name,
    agentWalletId: a.wallet.id,
    targetWalletId,
    amount,
    ...extra,
  });
  const bal = async (id: number) => toCents((await db.orm.public.Wallet.first({ id }))!.balance);

  it('rider top-up: receipt reflects cash collected, full credit, exact balances', async () => {
    process.env['TOPUP_DISCOUNT_JSON'] = JSON.stringify({ PROMO2: { amountOff: 2 } });
    try {
      const a = await agentWith(500);
      const r = await riderWallet();
      const res = await receipts.topUpWithReceipt(params(a, r.wallet.id, 100, { discountCode: 'promo2' }));

      expect(res.receipt?.kind).toBe('agent_rider_topup');
      expect(res.receipt?.amounts.cashCollected).toBe(98);
      expect(res.receipt?.amounts.walletCredit).toBe(100);
      expect(res.receipt?.wallet.balanceBefore).toBe(0);
      expect(res.receipt?.wallet.balanceAfter).toBe(100);
      expect(await bal(r.wallet.id)).toBe(10000);
      expect(await bal(a.wallet.id)).toBe(50000 - 9800);
    } finally {
      delete process.env['TOPUP_DISCOUNT_JSON'];
    }
  });

  it('owner top-up now issues a numbered receipt', async () => {
    const a = await agentWith(100);
    const user = await mkUser('owner');
    const owner = await db.orm.public.Owner.create({ name: 'Fleet Co', status: 'active', userId: user.id });
    const wallet = await db.orm.public.Wallet.create({ ownerId: owner.id, balance: '0.00', currency: DEFAULT_CURRENCY });

    const res = await receipts.topUpWithReceipt(params(a, wallet.id, 40));
    expect(res.receipt?.kind).toBe('agent_owner_topup');
    expect(res.receipt?.owner?.ownerId).toBe(owner.id);
    expect(res.receipt?.receiptNumber).toMatch(/^[A-Z]+-\d{4}-\d{6}$/);
    expect(await bal(wallet.id)).toBe(4000);
  });

  it('parallel top-ups get distinct receipt numbers and exact totals', async () => {
    const a = await agentWith(1000);
    const r = await riderWallet();
    const results = await Promise.all(
      Array.from({ length: 10 }, () => receipts.topUpWithReceipt(params(a, r.wallet.id, 10))),
    );
    const numbers = new Set(results.map((x) => x.receipt!.receiptNumber));
    expect(numbers.size).toBe(10);
    expect(await bal(r.wallet.id)).toBe(10000);
    expect(await bal(a.wallet.id)).toBe(100000 - 10000);
  });

  it('idempotency: same key replays the original; keys are scoped per agent; payload must match', async () => {
    const a = await agentWith(200);
    const b = await agentWith(200);
    const r = await riderWallet();
    const key = uniq('key');

    const first = await receipts.topUpWithReceipt(params(a, r.wallet.id, 25, { idempotencyKey: key }));
    const replay = await receipts.topUpWithReceipt(params(a, r.wallet.id, 25, { idempotencyKey: key }));
    expect(replay.transaction.id).toBe(first.transaction.id);
    expect(replay.receipt?.receiptNumber).toBe(first.receipt?.receiptNumber);
    expect(await bal(r.wallet.id)).toBe(2500);

    // Same key, different amount -> refused instead of silently returning another top-up.
    await expect(
      receipts.topUpWithReceipt(params(a, r.wallet.id, 30, { idempotencyKey: key })),
    ).rejects.toBeInstanceOf(ConflictException);

    // Another agent using the same key string gets their own top-up, never agent A's receipt.
    const other = await receipts.topUpWithReceipt(params(b, r.wallet.id, 5, { idempotencyKey: key }));
    expect(other.transaction.id).not.toBe(first.transaction.id);
    expect(other.receipt?.agent.id).toBe(b.agent.id);

    // Concurrent duplicates collapse to one posting.
    const dupKey = uniq('dup');
    const results = await Promise.allSettled(
      Array.from({ length: 4 }, () => receipts.topUpWithReceipt(params(a, r.wallet.id, 1, { idempotencyKey: dupKey }))),
    );
    expect(results.every((x) => x.status === 'fulfilled')).toBe(true);
    expect(new Set(results.map((x) => (x as PromiseFulfilledResult<{ transaction: { id: number } }>).value.transaction.id)).size).toBe(1);
    expect(await bal(r.wallet.id)).toBe(2500 + 500 + 100);
  });

  it('suspended agent cannot issue a top-up', async () => {
    const a = await agentWith(50);
    const r = await riderWallet();
    await db.orm.public.Agent.where({ id: a.agent.id }).update({ status: 'suspended' });
    await expect(receipts.topUpWithReceipt(params(a, r.wallet.id, 10))).rejects.toBeInstanceOf(HttpException);
    expect(await bal(r.wallet.id)).toBe(0);
  });

  it('reconciliation is clean for data produced through the real flows', async () => {
    const a = await agentWith(300);
    const r = await riderWallet();
    await receipts.topUpWithReceipt(params(a, r.wallet.id, 120));
    await receipts.topUpWithReceipt(params(a, r.wallet.id, 30));

    const summary = await recon.summary();
    expect(summary.unbalancedTransactions).toEqual([]);
    expect(summary.totals.ledger).toBe(0);
    const drifting = summary.accountsWithDrift.filter(
      (acc) => acc.kind === 'wallet' && (acc.id === a.wallet.id || acc.id === r.wallet.id),
    );
    expect(drifting).toEqual([]);

    const statement = await recon.agentStatement(a.agent.id, {});
    expect(statement.floatBought).toBe(300);
    expect(statement.cashCollectedReceipts).toBe(150);
    expect(statement.cashCollectedLedger).toBe(150);
    expect(statement.receiptsMatchLedger).toBe(true);
    expect(statement.floatOnHand).toBe(150);
    expect(statement.reconciled).toBe(true);
  });

  it('reconciliation flags a swap marked paid with no ledger entry (the old admin-edit hole)', async () => {
    const r = await riderWallet();
    const n = uniq('badswap');
    const swap = await db.orm.public.SwapTransaction.create({
      userId: r.user.id,
      bikeId: (await db.orm.public.Bike.create({ plateNumber: n, serialNumber: n, model: 'm' })).id,
      stationId: (await db.orm.public.Station.create({ code: n, name: n })).id,
      cardId: (await db.orm.public.NfcCard.create({ token: n, serialNumber: n, type: 'x' })).id,
      status: 'completed',
      paymentStatus: 'captured',
      fee: '5.00',
    });
    const report = await recon.swapRevenue({});
    expect(report.mismatches.map((m) => m.swapId)).toContain(swap.id);
  });
});
