import '../load-env.js';
import { ConflictException, HttpException } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AgentsService } from '../agents/agents.service.js';
import { DEFAULT_CURRENCY } from '../config/default-currency.js';
import { db } from '../prisma/db.js';
import { LedgerService } from '../ledger/ledger.service.js';
import { AGENT_COMMISSION_EXPENSE_ACCOUNT_CODE } from '../ledger/ledger.types.js';
import { fromCents, toCents } from '../ledger/money.js';
import { LEDGER_REFERENCE_PATTERN } from '../ledger/ledger-reference.js';
import { ensureReceiptSequence, ensureSystemLedgerAccounts } from '../ledger/system-accounts.js';
import { PrismaService } from '../prisma.service.js';
import { ReconciliationService } from '../reconciliation/reconciliation.service.js';
import { allocateReceiptNumberInTx, documentYear } from './receipt-sequence.js';
import { ReceiptsService } from './receipts.service.js';

/** Real Postgres (DATABASE_URL). Everything is created through the real services, so reconciliation must be clean. */
describe.sequential('Top-up receipts & reconciliation (integration)', { timeout: 120_000 }, () => {
  const prisma = { db } as PrismaService;
  const ledger = new LedgerService(prisma);
  const receipts = new ReceiptsService(prisma, ledger);
  const agents = new AgentsService(prisma, ledger, receipts);
  const recon = new ReconciliationService(prisma);
  const ref = `r${Date.now()}`;
  let seq = 0;
  const uniq = (label: string) => `${ref}-${label}-${++seq}`;
  let roleId: number;
  let companyAccountId: number;
  // Pin the commission settings so the expected balances don't depend on the developer's .env.
  const savedCommissionEnv = {
    rate: process.env['AGENT_COMMISSION_RATE_BPS'],
    max: process.env['AGENT_COMMISSION_MAX'],
  };

  afterAll(() => {
    for (const [name, value] of [
      ['AGENT_COMMISSION_RATE_BPS', savedCommissionEnv.rate],
      ['AGENT_COMMISSION_MAX', savedCommissionEnv.max],
    ] as const) {
      if (value === undefined) {
        delete process.env[name];
      } else {
        process.env[name] = value;
      }
    }
  });

  beforeAll(async () => {
    process.env['AGENT_COMMISSION_RATE_BPS'] = '200';
    delete process.env['AGENT_COMMISSION_MAX'];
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
    const agent = await db.orm.public.Agent.create({
      name: 'Agent A',
      phone: '+250788000111',
      status: 'active',
      userId: user.id,
    });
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
  const commissionAccountCents = async () =>
    toCents((await db.orm.public.RevenueAccount.first({ code: AGENT_COMMISSION_EXPENSE_ACCOUNT_CODE }))!.balance);
  const commissionsFor = (topUpTransactionId: number) =>
    db.orm.public.LedgerTransaction.include('lines')
      .where({ idempotencyKey: LedgerService.agentCommissionIdempotencyKey(topUpTransactionId) })
      .all();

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
      // Our receipt number is the counterparty reference; the entry has its own opaque one.
      expect(res.transaction.externalReference).toBe(res.receipt?.receiptNumber);
      expect(res.transaction.reference).toMatch(LEDGER_REFERENCE_PATTERN);
      expect(res.receipt?.ledgerReference).toBe(res.transaction.reference);
      expect(res.receipt?.textLines).toContain(res.transaction.reference);
      expect(await bal(r.wallet.id)).toBe(10000);
      // Commission is 2% of the 98.00 the agent collected, not of the company-funded discount.
      expect(res.commission?.amount).toBe(1.96);
      expect(await bal(a.wallet.id)).toBe(50000 - 9800 + 196);
    } finally {
      delete process.env['TOPUP_DISCOUNT_JSON'];
    }
  });

  it('pays the agent 2% of the cash collected into their float, from agent_commissions', async () => {
    const a = await agentWith(100);
    const r = await riderWallet();
    const expenseBefore = await commissionAccountCents();

    const res = await receipts.topUpWithReceipt(params(a, r.wallet.id, 10));

    expect(res.commission).toMatchObject({ amount: 0.2, rateBps: 200, currency: DEFAULT_CURRENCY });
    expect(await bal(r.wallet.id)).toBe(1000);
    expect(await bal(a.wallet.id)).toBe(10000 - 1000 + 20);
    expect(await commissionAccountCents()).toBe(expenseBefore - 20);

    const posted = await commissionsFor(res.transaction.id);
    expect(posted).toHaveLength(1);
    expect(posted[0]).toMatchObject({
      id: res.commission?.ledgerTransactionId,
      kind: 'agent_commission',
      walletId: a.wallet.id,
      actorUserId: a.user.id,
      description: `Commission 2.00% on ${res.receipt?.receiptNumber}`,
    });

    const row = await db.orm.public.AgentTopUpReceipt.first({ ledgerTransactionId: res.transaction.id });
    expect(row?.commissionRateBps).toBe(200);
    expect(toCents(row!.commissionAmount)).toBe(20);
    // The customer's printed receipt says nothing about the agent's commission.
    expect(res.receipt?.textLines.join('\n')).not.toMatch(/commission/i);
  });

  it('replays and concurrent duplicates never pay commission twice', async () => {
    const a = await agentWith(100);
    const r = await riderWallet();

    const key = uniq('ckey');
    const first = await receipts.topUpWithReceipt(params(a, r.wallet.id, 10, { idempotencyKey: key }));
    const replay = await receipts.topUpWithReceipt(params(a, r.wallet.id, 10, { idempotencyKey: key }));
    expect(replay.commission).toEqual(first.commission);

    const dupKey = uniq('cdup');
    const raced = await Promise.all(
      Array.from({ length: 4 }, () => receipts.topUpWithReceipt(params(a, r.wallet.id, 5, { idempotencyKey: dupKey }))),
    );
    expect(new Set(raced.map((x) => x.commission?.ledgerTransactionId)).size).toBe(1);

    expect(await commissionsFor(first.transaction.id)).toHaveLength(1);
    expect(await commissionsFor(raced[0]!.transaction.id)).toHaveLength(1);
    // 15.00 of float given out, 0.20 + 0.10 of commission back.
    expect(await bal(a.wallet.id)).toBe(10000 - 1500 + 30);
  });

  it('pays no commission when it rounds down to nothing or is turned off', async () => {
    const a = await agentWith(100);
    const r = await riderWallet();

    const tiny = await receipts.topUpWithReceipt(params(a, r.wallet.id, 0.49));
    expect(tiny.commission).toBeNull();
    expect(await commissionsFor(tiny.transaction.id)).toEqual([]);
    const tinyRow = await db.orm.public.AgentTopUpReceipt.first({ ledgerTransactionId: tiny.transaction.id });
    expect(tinyRow?.commissionRateBps).toBe(200);
    expect(toCents(tinyRow!.commissionAmount)).toBe(0);

    process.env['AGENT_COMMISSION_RATE_BPS'] = '0';
    try {
      const off = await receipts.topUpWithReceipt(params(a, r.wallet.id, 50));
      expect(off.commission).toBeNull();
      expect(await commissionsFor(off.transaction.id)).toEqual([]);
    } finally {
      process.env['AGENT_COMMISSION_RATE_BPS'] = '200';
    }
    expect(await bal(a.wallet.id)).toBe(10000 - 49 - 5000);
  });

  it('caps the commission on a single top-up', async () => {
    process.env['AGENT_COMMISSION_MAX'] = '0.50';
    try {
      const a = await agentWith(1000);
      const r = await riderWallet();
      const res = await receipts.topUpWithReceipt(params(a, r.wallet.id, 100));
      expect(res.commission?.amount).toBe(0.5);
      expect(await bal(a.wallet.id)).toBe(100000 - 10000 + 50);
    } finally {
      delete process.env['AGENT_COMMISSION_MAX'];
    }
  });

  it('an invalid commission setting fails the top-up before any money moves', async () => {
    const a = await agentWith(100);
    const r = await riderWallet();
    process.env['AGENT_COMMISSION_RATE_BPS'] = 'two percent';
    try {
      await expect(receipts.topUpWithReceipt(params(a, r.wallet.id, 10))).rejects.toBeInstanceOf(HttpException);
    } finally {
      process.env['AGENT_COMMISSION_RATE_BPS'] = '200';
    }
    expect(await bal(a.wallet.id)).toBe(10000);
    expect(await bal(r.wallet.id)).toBe(0);
  });

  it("an agent's commission report covers only their own top-ups", async () => {
    const a = await agentWith(500);
    const b = await agentWith(500);
    const r = await riderWallet();
    const first = await receipts.topUpWithReceipt(params(a, r.wallet.id, 10));
    const second = await receipts.topUpWithReceipt(params(a, r.wallet.id, 250));
    await receipts.topUpWithReceipt(params(b, r.wallet.id, 40));

    const report = await agents.myCommissions(a.user.id, {});
    expect(report).toMatchObject({ rateBps: 200, currency: DEFAULT_CURRENCY, truncated: false });
    expect(report.totals).toEqual({ topUps: 2, cashCollected: 260, commission: 5.2 });
    expect(report.rows.map((row) => row.receiptNumber)).toEqual([
      second.receipt!.receiptNumber,
      first.receipt!.receiptNumber,
    ]);
    expect(report.rows[0]).toMatchObject({
      customerKind: 'rider',
      customerName: 'rider T',
      cashCollected: 250,
      rateBps: 200,
      commission: 5,
    });

    const other = await agents.myCommissions(b.user.id, {});
    expect(other.totals).toEqual({ topUps: 1, cashCollected: 40, commission: 0.8 });

    const before = await agents.myCommissions(a.user.id, { to: '2000-01-01T00:00:00Z' });
    expect(before.totals).toEqual({ topUps: 0, cashCollected: 0, commission: 0 });
    expect(before.rows).toEqual([]);
  });

  it('viewing a receipt returns it as issued and is not counted as a reprint', async () => {
    const a = await agentWith(500);
    const b = await agentWith(500);
    const r = await riderWallet();
    const issued = (await receipts.topUpWithReceipt(params(a, r.wallet.id, 20))).receipt!;
    const reprints = async () =>
      (await db.orm.public.AgentTopUpReceipt.first({ receiptNumber: issued.receiptNumber }))!.reprintCount;

    expect(await agents.viewMyReceipt(issued.receiptNumber, a.user.id)).toEqual(issued);
    expect(await receipts.viewReceipt(issued.receiptNumber, { backOffice: true })).toEqual(issued);
    expect(await reprints()).toBe(0);

    // Another agent may not read it; an unknown number is a 404.
    await expect(agents.viewMyReceipt(issued.receiptNumber, b.user.id)).rejects.toBeInstanceOf(HttpException);
    await expect(receipts.viewReceipt(`${ref}-missing`, { backOffice: true })).rejects.toMatchObject({ status: 404 });

    // The POS reprint still counts, and the printed lines carry the duplicate banner.
    const reprinted = await agents.getReceipt(issued.receiptNumber, a.user.id, false);
    expect(reprinted.reprint).toBe(true);
    expect(reprinted.textLines.join('\n')).toMatch(/DUPLICAT[AE] \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/);
    expect(issued.textLines.join('\n')).not.toMatch(/DUPLICAT[AE]/);
    expect(await reprints()).toBe(1);

    // Viewing after a reprint still shows the receipt as issued.
    expect(await receipts.viewReceipt(issued.receiptNumber, { backOffice: true })).toEqual(issued);
  });

  it("prints the agent's phone under the agent's name", async () => {
    const a = await agentWith(500);
    const r = await riderWallet();
    const { receipt } = await agents.topUp(a.user.id, { walletId: r.wallet.id, amount: 5 });

    expect(receipt!.agent.phone).toBe('+250788000111');
    const agentLine = receipt!.textLines.indexOf('Agent: Agent A');
    expect(agentLine).toBeGreaterThan(-1);
    expect(receipt!.textLines[agentLine + 1]).toMatch(/: \+250788000111$/);
  });

  it("back office lists one agent's receipts for a period, newest first", async () => {
    const a = await agentWith(500);
    const b = await agentWith(500);
    const r = await riderWallet();
    const first = await receipts.topUpWithReceipt(params(a, r.wallet.id, 10));
    const second = await receipts.topUpWithReceipt(params(a, r.wallet.id, 30));
    await receipts.topUpWithReceipt(params(b, r.wallet.id, 40));

    const list = await receipts.listAgentReceiptRows(a.agent.id, {}, 500);
    expect(list.truncated).toBe(false);
    expect(list.rows.map((row) => row.receiptNumber)).toEqual([
      second.receipt!.receiptNumber,
      first.receipt!.receiptNumber,
    ]);
    expect(list.rows[1]).toMatchObject({ customerKind: 'rider', cashCollected: 10, commission: 0.2 });

    const capped = await receipts.listAgentReceiptRows(a.agent.id, {}, 1);
    expect(capped).toMatchObject({ truncated: true, rows: [{ receiptNumber: second.receipt!.receiptNumber }] });

    expect((await receipts.listAgentReceiptRows(a.agent.id, { to: '2000-01-01T00:00:00Z' }, 500)).rows).toEqual([]);
  });

  it('the finance report lists commission per agent, with zeros for idle agents', async () => {
    const a = await agentWith(500);
    const idle = await agentWith(10);
    const r = await riderWallet();
    await receipts.topUpWithReceipt(params(a, r.wallet.id, 100));
    await receipts.topUpWithReceipt(params(a, r.wallet.id, 50));

    const report = await recon.agentCommissions({});
    expect(report.agents.find((row) => row.agentId === a.agent.id)).toMatchObject({
      topUps: 2,
      cashCollected: 150,
      commission: 3,
      floatOnHand: 353, // 500 − 150 + 3
    });
    expect(report.agents.find((row) => row.agentId === idle.agent.id)).toMatchObject({
      topUps: 0,
      cashCollected: 0,
      commission: 0,
      floatOnHand: 10,
    });
    expect(report.totals.commission).toBe(
      fromCents(report.agents.reduce((sum, row) => sum + toCents(row.commission), 0)),
    );
  });

  it('a document series restarts at 1 in a new year and never goes back a year', async () => {
    // A series of its own (id and prefix unused by the app), so no real receipt number is touched.
    const series = { id: 9000 + (Date.now() % 1000), prefix: () => 'ZZ' };
    const thisYear = documentYear(new Date());
    await db.orm.public.ReceiptSequence.create({ id: series.id, prefix: 'ZZ', year: thisYear - 1, lastValue: 41 });
    try {
      const first = await db.transaction((tx) => allocateReceiptNumberInTx(tx, new Date(), series));
      const second = await db.transaction((tx) => allocateReceiptNumberInTx(tx, new Date(), series));
      expect([first, second]).toEqual([`ZZ-${thisYear}-000001`, `ZZ-${thisYear}-000002`]);

      const lastYear = new Date(Date.UTC(thisYear - 1, 5, 1));
      expect(await db.transaction((tx) => allocateReceiptNumberInTx(tx, lastYear, series))).toBe(
        `ZZ-${thisYear}-000003`,
      );
    } finally {
      await db.orm.public.ReceiptSequence.where({ id: series.id }).delete();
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
    expect(await bal(a.wallet.id)).toBe(100000 - 10000 + 10 * 20); // plus 0.20 commission each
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
      (acc) =>
        (acc.kind === 'wallet' && (acc.id === a.wallet.id || acc.id === r.wallet.id)) ||
        acc.label.startsWith(`${AGENT_COMMISSION_EXPENSE_ACCOUNT_CODE} `),
    );
    expect(drifting).toEqual([]);

    const statement = await recon.agentStatement(a.agent.id, {});
    expect(statement.floatBought).toBe(300);
    expect(statement.cashCollectedReceipts).toBe(150);
    expect(statement.cashCollectedLedger).toBe(150);
    expect(statement.receiptsMatchLedger).toBe(true);
    expect(statement.commissionEarnedLedger).toBe(3);
    expect(statement.commissionOnReceipts).toBe(3);
    expect(statement.commissionMatchesLedger).toBe(true);
    expect(statement.floatOnHand).toBe(153); // 300 − 150 + 3 commission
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
