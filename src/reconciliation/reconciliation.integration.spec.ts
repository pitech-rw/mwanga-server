import '../load-env.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_CURRENCY } from '../config/default-currency.js';
import { newLedgerReference } from '../ledger/ledger-reference.js';
import { ensureSystemLedgerAccounts } from '../ledger/system-accounts.js';
import { db } from '../prisma/db.js';
import type { PrismaService } from '../prisma.service.js';
import { ReconciliationService } from './reconciliation.service.js';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const ROLLBACK = new Error('rollback');

/**
 * Real Postgres (DATABASE_URL). Every test runs in a transaction that is rolled back, so nothing is
 * left behind. Assertions use only the test's own fixtures (its own accounts, agent and a date
 * window no real data occupies), so they hold whatever else the database contains.
 */
async function withRollback(fn: (service: ReconciliationService, tx: Tx) => Promise<void>) {
  try {
    await db.transaction(async (tx) => {
      await fn(new ReconciliationService({ db: tx } as unknown as PrismaService), tx);
      throw ROLLBACK;
    });
  } catch (error) {
    if (error !== ROLLBACK) {
      throw error;
    }
  }
}

describe.sequential('ReconciliationService SQL aggregates (integration)', { timeout: 60_000 }, () => {
  const ref = `rc${Date.now()}`;
  let roleId: number;
  let seq = 0;

  beforeAll(async () => {
    await db.connect({ url: process.env['DATABASE_URL']! });
    await ensureSystemLedgerAccounts(db);
    roleId = (await db.orm.public.Role.orderBy((r) => r.id.asc()).first())!.id;
  });

  async function revenueAccount(tx: Tx, code: string) {
    return (await tx.orm.public.RevenueAccount.where({ code }).first())!;
  }

  function createUser(tx: Tx, type: 'rider' | 'agent') {
    const name = `${ref}-${type}-${++seq}`;
    return tx.orm.public.User.create({
      username: name,
      firstName: type,
      lastName: 't',
      email: `${name}@example.com`,
      type,
      roleId,
      isActive: true,
    });
  }

  /** A wallet needs exactly one holder: give it a fresh rider. */
  async function riderWallet(tx: Tx, balance: string) {
    const rider = await createUser(tx, 'rider');
    return tx.orm.public.Wallet.create({ userId: rider.id, balance, currency: DEFAULT_CURRENCY });
  }

  it('summary: per-account ledger net and drift, and lists unbalanced transactions', async () => {
    await withRollback(async (service, tx) => {
      const o = tx.orm.public;
      const wallet = await riderWallet(tx, '10.00');
      const company = await o.CompanyAccount.create({
        name: `${ref} co`,
        accountNumber: `${ref}-co`,
        currency: DEFAULT_CURRENCY,
        balance: '7.00',
      });

      // Balanced: wallet → company 7.00, the wallet side split over two lines.
      const balanced = await o.LedgerTransaction.create({ reference: newLedgerReference(), kind: 'adjustment' });
      await o.LedgerLine.create({ transactionId: balanced.id, direction: 'debit', amount: '4.50', walletId: wallet.id });
      await o.LedgerLine.create({ transactionId: balanced.id, direction: 'debit', amount: '2.50', walletId: wallet.id });
      await o.LedgerLine.create({
        transactionId: balanced.id,
        direction: 'credit',
        amount: '7.00',
        companyAccountId: company.id,
      });
      // Unbalanced: one debit line only.
      const unbalanced = await o.LedgerTransaction.create({ reference: newLedgerReference(), kind: 'adjustment' });
      await o.LedgerLine.create({ transactionId: unbalanced.id, direction: 'debit', amount: '1.23', walletId: wallet.id });

      const summary = await service.summary();

      const walletRow = summary.accounts.find((a) => a.kind === 'wallet' && a.id === wallet.id);
      expect(walletRow).toMatchObject({ cached: 10, ledger: -8.23, drift: 18.23 });
      const companyRow = summary.accounts.find((a) => a.kind === 'company' && a.id === company.id);
      expect(companyRow).toMatchObject({ cached: 7, ledger: 7, drift: 0 });
      expect(summary.accountsWithDrift.map((a) => `${a.kind}:${a.id}`)).toContain(`wallet:${wallet.id}`);

      expect(summary.unbalancedTransactions).toContainEqual({ transactionId: unbalanced.id, debit: 1.23, credit: 0 });
      expect(summary.unbalancedTransactions.map((t) => t.transactionId)).not.toContain(balanced.id);
      expect(summary.healthy).toBe(false);
    });
  });

  it('agentStatement: per-kind totals and receipts, filtered to [from, to)', async () => {
    await withRollback(async (service, tx) => {
      const o = tx.orm.public;
      const user = await createUser(tx, 'agent');
      const agent = await o.Agent.create({ name: `${ref}`, status: 'active', userId: user.id });
      const wallet = await o.Wallet.create({ agentId: agent.id, balance: '62.50', currency: DEFAULT_CURRENCY });

      const post = async (kind: 'float_topup' | 'agent_topup' | 'adjustment', at: string, direction: 'debit' | 'credit', amount: string) => {
        const t = await o.LedgerTransaction.create({ reference: newLedgerReference(), kind, createdAt: new Date(at), walletId: wallet.id });
        await o.LedgerLine.create({ transactionId: t.id, direction, amount, walletId: wallet.id });
        return t;
      };
      await post('float_topup', '2031-01-01T09:00:00Z', 'credit', '100.00');
      const sale = await post('agent_topup', '2031-01-02T09:00:00Z', 'debit', '30.00');
      await post('agent_topup', '2031-01-03T00:00:00Z', 'debit', '10.00'); // excluded by to=2031-01-03
      await post('adjustment', '2031-01-02T12:00:00Z', 'credit', '2.50');

      await o.AgentTopUpReceipt.create({
        receiptNumber: `${ref}-1`,
        ledgerTransactionId: sale.id,
        agentId: agent.id,
        actorUserId: user.id,
        walletId: wallet.id,
        currency: DEFAULT_CURRENCY,
        cashCollected: '30.00',
        discountAmount: '1.00',
        walletCredit: '31.00',
        balanceBefore: '0.00',
        balanceAfter: '31.00',
        pricingVersion: 'test',
        document: '{}',
        createdAt: new Date('2031-01-02T09:00:00Z'),
      });

      const all = await service.agentStatement(agent.id, {});
      expect(all).toMatchObject({
        floatBought: 100,
        cashCollectedLedger: 40,
        otherMovements: 2.5,
        floatOnHand: 62.5,
        receiptCount: 1,
        cashCollectedReceipts: 30,
        walletCreditIssued: 31,
        promoAbsorbedByCompany: 1,
        receiptsMatchLedger: false, // the 10.00 sale has no receipt
        reconciled: true, // 100 − 40 + 2.50 = 62.50
      });

      const window = await service.agentStatement(agent.id, { from: '2031-01-02', to: '2031-01-03' });
      expect(window).toMatchObject({
        floatBought: 0,
        cashCollectedLedger: 30,
        otherMovements: 2.5,
        receiptCount: 1,
        cashCollectedReceipts: 30,
        receiptsMatchLedger: true,
        reconciled: null,
      });
    });
  });

  it('agentStatement & agentCommissions: commission is its own line, checked against receipts', async () => {
    await withRollback(async (service, tx) => {
      const o = tx.orm.public;
      const at = new Date('2031-02-01T09:00:00Z');
      const user = await createUser(tx, 'agent');
      const agent = await o.Agent.create({ name: `${ref}-c`, status: 'active', userId: user.id });
      const idleUser = await createUser(tx, 'agent');
      const idle = await o.Agent.create({ name: `${ref}-idle`, status: 'active', userId: idleUser.id });
      const wallet = await o.Wallet.create({ agentId: agent.id, balance: '70.60', currency: DEFAULT_CURRENCY });

      const post = async (kind: 'float_topup' | 'agent_topup' | 'agent_commission', direction: 'debit' | 'credit', amount: string) => {
        const t = await o.LedgerTransaction.create({ reference: newLedgerReference(), kind, createdAt: at, walletId: wallet.id });
        await o.LedgerLine.create({ transactionId: t.id, direction, amount, walletId: wallet.id });
        return t;
      };
      await post('float_topup', 'credit', '100.00');
      const sale = await post('agent_topup', 'debit', '30.00');
      await post('agent_commission', 'credit', '0.60');
      await o.AgentTopUpReceipt.create({
        receiptNumber: `${ref}-c1`,
        ledgerTransactionId: sale.id,
        agentId: agent.id,
        actorUserId: user.id,
        walletId: wallet.id,
        currency: DEFAULT_CURRENCY,
        cashCollected: '30.00',
        walletCredit: '30.00',
        balanceBefore: '0.00',
        balanceAfter: '30.00',
        pricingVersion: 'test',
        document: '{}',
        commissionRateBps: 200,
        commissionAmount: '0.60',
        createdAt: at,
      });

      expect(await service.agentStatement(agent.id, {})).toMatchObject({
        floatBought: 100,
        cashCollectedLedger: 30,
        commissionEarnedLedger: 0.6,
        commissionOnReceipts: 0.6,
        commissionMatchesLedger: true,
        otherMovements: 0, // commission is no longer lumped in here
        floatOnHand: 70.6,
        reconciled: true, // 100 − 30 + 0.60 = 70.60
      });

      const report = await service.agentCommissions({ from: '2031-02-01', to: '2031-02-02' });
      expect(report.agents.find((row) => row.agentId === agent.id)).toMatchObject({
        name: `${ref}-c`,
        topUps: 1,
        cashCollected: 30,
        commission: 0.6,
        floatOnHand: 70.6,
      });
      // An agent with no wallet and no top-ups is still listed, with zeros.
      expect(report.agents.find((row) => row.agentId === idle.id)).toMatchObject({
        topUps: 0,
        cashCollected: 0,
        commission: 0,
        floatOnHand: 0,
      });

      const before = await service.agentCommissions({ from: '2031-01-01', to: '2031-02-01' });
      expect(before.agents.find((row) => row.agentId === agent.id)).toMatchObject({ topUps: 0, commission: 0 });
    });
  });

  it('swapRevenue: daily buckets (UTC or tz) of fees, VAT and refunds within [from, to)', async () => {
    await withRollback(async (service, tx) => {
      const o = tx.orm.public;
      const revenue = await revenueAccount(tx, 'swap_fees');
      const tax = await revenueAccount(tx, 'tax_payable');
      const payer = await riderWallet(tx, '0.00');

      const post = async (kind: 'swap_fee' | 'swap_refund', at: string, net: string, vat: string) => {
        const t = await o.LedgerTransaction.create({ reference: newLedgerReference(), kind, createdAt: new Date(at) });
        const [toAccount, toWallet] = kind === 'swap_fee' ? (['credit', 'debit'] as const) : (['debit', 'credit'] as const);
        const gross = (Number(net) + Number(vat)).toFixed(2);
        await o.LedgerLine.create({ transactionId: t.id, direction: toWallet, amount: gross, walletId: payer.id });
        await o.LedgerLine.create({ transactionId: t.id, direction: toAccount, amount: net, revenueAccountId: revenue.id });
        await o.LedgerLine.create({ transactionId: t.id, direction: toAccount, amount: vat, revenueAccountId: tax.id });
      };
      await post('swap_fee', '2031-01-01T00:00:00Z', '2.00', '0.36');
      await post('swap_fee', '2031-01-01T23:59:59.999Z', '1.00', '0.18');
      await post('swap_fee', '2031-01-02T10:00:00Z', '4.00', '0.72');
      await post('swap_refund', '2031-01-02T11:00:00Z', '1.00', '0.18');
      await post('swap_fee', '2031-01-03T00:00:00Z', '9.00', '1.62'); // excluded by to=2031-01-03

      const report = await service.swapRevenue({ from: '2031-01-01', to: '2031-01-03' });

      expect(report.daily).toEqual([
        {
          date: '2031-01-01',
          swapsCaptured: 2,
          feeRevenue: 3,
          vat: 0.54,
          refundedRevenue: 0,
          refundedVat: 0,
          refunds: 0,
          netRevenue: 3,
          netVat: 0.54,
        },
        {
          date: '2031-01-02',
          swapsCaptured: 1,
          feeRevenue: 4,
          vat: 0.72,
          refundedRevenue: 1,
          refundedVat: 0.18,
          refunds: 1,
          netRevenue: 3,
          netVat: 0.54,
        },
      ]);
      expect(report.totals).toEqual({ netRevenue: 6, netVat: 1.08 });
      expect(report.timeZone).toBe('UTC');

      // Kigali is UTC+2: the swap at 23:59 UTC on the 1st happened on the 2nd there.
      const kigali = await service.swapRevenue({ from: '2031-01-01', to: '2031-01-03', tz: 'Africa/Kigali' });
      expect(kigali.timeZone).toBe('Africa/Kigali');
      expect(kigali.daily.map((d) => [d.date, d.swapsCaptured, d.refunds, d.netRevenue, d.netVat])).toEqual([
        ['2031-01-01', 1, 0, 2, 0.36],
        ['2031-01-02', 2, 1, 4, 0.72],
      ]);
      expect(kigali.totals).toEqual(report.totals);
    });
  });
});
