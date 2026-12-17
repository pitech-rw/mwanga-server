import '../load-env.js';
import { ConflictException, HttpException } from '@nestjs/common';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_CURRENCY } from '../config/default-currency.js';
import { db } from '../prisma/db.js';
import { LedgerService } from './ledger.service.js';
import { toCents } from './money.js';
import { PrismaService } from '../prisma.service.js';
import { LEDGER_REFERENCE_PATTERN } from './ledger-reference.js';
import { ensureReceiptSequence, ensureSystemLedgerAccounts } from './system-accounts.js';

/**
 * Runs against the DATABASE_URL database. Use a disposable database (never prod):
 *   DATABASE_URL=postgresql://…/mwangatest npx prisma db migrate && npx vitest run src/ledger
 * Every test creates its own users/wallets and asserts balances against the ledger lines.
 */
describe.sequential('LedgerService (integration)', { timeout: 120_000 }, () => {
  const prisma = { db } as PrismaService;
  const ledger = new LedgerService(prisma);
  const ref = `t${Date.now()}`;
  let seq = 0;
  const uniq = (label: string) => `${ref}-${label}-${++seq}`;

  let companyAccountId: number;
  let roleId: number;

  beforeAll(async () => {
    await db.connect({ url: process.env['DATABASE_URL']! });
    await ensureSystemLedgerAccounts(db);
    await ensureReceiptSequence(db);

    const role = await db.orm.public.Role.orderBy((r) => r.id.asc()).first();
    if (!role) {
      throw new Error('Integration test requires at least one Role row');
    }
    roleId = role.id;

    const company = await db.orm.public.CompanyAccount.create({
      name: 'Integration collections',
      accountNumber: uniq('co'),
      currency: DEFAULT_CURRENCY,
      balance: '100000.00',
    });
    companyAccountId = company.id;
  });

  afterEach(() => {
    delete process.env['SWAP_FEE_VAT_RATE_BPS'];
  });

  // ---------- fixtures ----------
  async function createUser(type: 'agent' | 'rider') {
    const name = uniq(type);
    return db.orm.public.User.create({
      username: name,
      firstName: type,
      lastName: 'Test',
      email: `${name}@example.com`,
      type,
      roleId,
      isActive: true,
    });
  }

  async function createRiderWallet(balance = '0.00') {
    const user = await createUser('rider');
    const wallet = await db.orm.public.Wallet.create({
      userId: user.id,
      balance,
      currency: DEFAULT_CURRENCY,
    });
    return { user, wallet };
  }

  async function createFundedAgent(float: number) {
    const user = await createUser('agent');
    const agent = await db.orm.public.Agent.create({ name: 'Agent', status: 'active', userId: user.id });
    const wallet = await db.orm.public.Wallet.create({
      agentId: agent.id,
      balance: '0.00',
      currency: DEFAULT_CURRENCY,
    });
    if (float > 0) {
      await db.transaction((tx) =>
        ledger.creditFloatInTx(tx, {
          walletId: wallet.id,
          companyAccountId,
          amount: float,
          externalReference: uniq('fund'),
        }),
      );
    }
    return { user, agent, wallet };
  }

  async function createSwapRow(userId: number) {
    const n = uniq('swapfx');
    const bike = await db.orm.public.Bike.create({ plateNumber: n, serialNumber: n, model: 'm' });
    const station = await db.orm.public.Station.create({ code: n, name: n });
    const card = await db.orm.public.NfcCard.create({ token: n, serialNumber: n, type: 'x' });
    return db.orm.public.SwapTransaction.create({
      userId,
      bikeId: bike.id,
      stationId: station.id,
      cardId: card.id,
      status: 'assigned',
    });
  }

  const balanceOf = async (walletId: number) =>
    Number((await db.orm.public.Wallet.first({ id: walletId }))!.balance);
  const revenueOf = async (code: string) =>
    Number((await db.orm.public.RevenueAccount.where({ code }).first())!.balance);

  /** Wallet cached balance must equal Σcredits − Σdebits over its ledger lines. */
  async function assertWalletMatchesLedger(walletId: number, opening = 0) {
    const lines = await db.orm.public.LedgerLine.where({ walletId }).all();
    const net = lines.reduce(
      (sum, line) => sum + (line.direction === 'credit' ? 1 : -1) * toCents(line.amount),
      0,
    );
    expect(toCents(await balanceOf(walletId))).toBe(net + toCents(opening));
  }

  // ---------- company float -> agent ----------
  it('credits agent float via double-entry and updates both balances', async () => {
    const before = Number((await db.orm.public.CompanyAccount.first({ id: companyAccountId }))!.balance);
    const { wallet } = await createFundedAgent(123.45);

    expect(await balanceOf(wallet.id)).toBe(123.45);
    const after = Number((await db.orm.public.CompanyAccount.first({ id: companyAccountId }))!.balance);
    expect(toCents(after)).toBe(toCents(before) - 12345);
    await assertWalletMatchesLedger(wallet.id);
  });

  it('rejects float credit into a non-agent wallet', async () => {
    const { wallet } = await createRiderWallet();
    await expect(
      db.transaction((tx) =>
        ledger.creditFloatInTx(tx, {
          walletId: wallet.id,
          companyAccountId,
          amount: 10,
          externalReference: uniq('bad-float'),
        }),
      ),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('rejects float credit when the company account is short', async () => {
    const { wallet } = await createFundedAgent(0);
    await expect(
      db.transaction((tx) =>
        ledger.creditFloatInTx(tx, {
          walletId: wallet.id,
          companyAccountId,
          amount: 999_999,
          externalReference: uniq('overspend'),
        }),
      ),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('records bank transfer, mobile money, and cash funding on float credit', async () => {
    const { wallet } = await createFundedAgent(0);

    const bank = await db.transaction((tx) =>
      ledger.creditFloatInTx(tx, {
        walletId: wallet.id,
        companyAccountId,
        amount: 10,
        fundingMethod: 'bank_transfer',
        externalReference: uniq('bank'),
      }),
    );
    expect(bank.fundingMethod).toBe('bank_transfer');
    expect(bank.externalReference).toBeTruthy();
    expect(bank.payerPhone).toBeNull();

    const momoRef = uniq('momo');
    const momo = await db.transaction((tx) =>
      ledger.creditFloatInTx(tx, {
        walletId: wallet.id,
        companyAccountId,
        amount: 5,
        fundingMethod: 'mobile_money',
        externalReference: momoRef,
        payerPhone: '243800000001',
      }),
    );
    expect(momo.fundingMethod).toBe('mobile_money');
    expect(momo.externalReference).toBe(momoRef);
    expect(momo.payerPhone).toBe('243800000001');

    await expect(
      db.transaction((tx) =>
        ledger.creditFloatInTx(tx, {
          walletId: wallet.id,
          companyAccountId,
          amount: 1,
          fundingMethod: 'mobile_money',
          externalReference: uniq('momo-nophone'),
        }),
      ),
    ).rejects.toBeInstanceOf(HttpException);

    const cashReceipt = uniq('receipt');
    const cash = await db.transaction((tx) =>
      ledger.creditFloatInTx(tx, {
        walletId: wallet.id,
        companyAccountId,
        amount: 3,
        fundingMethod: 'cash',
        externalReference: cashReceipt,
      }),
    );
    expect(cash.fundingMethod).toBe('cash');
    expect(cash.externalReference).toBe(cashReceipt);
    expect(cash.payerPhone).toBeNull();

    // Cash needs its receipt number like any other proof of payment.
    await expect(
      db.transaction((tx) =>
        ledger.creditFloatInTx(tx, { walletId: wallet.id, companyAccountId, amount: 2, fundingMethod: 'cash' }),
      ),
    ).rejects.toBeInstanceOf(HttpException);
    expect(await balanceOf(wallet.id)).toBe(18);
  });

  it('rejects a duplicate externalReference', async () => {
    const { wallet } = await createFundedAgent(0);
    const externalReference = uniq('dup');
    const credit = () =>
      db.transaction((tx) =>
        ledger.creditFloatInTx(tx, { walletId: wallet.id, companyAccountId, amount: 10, externalReference }),
      );
    await credit();
    await expect(credit()).rejects.toBeInstanceOf(ConflictException);
    expect(await balanceOf(wallet.id)).toBe(10);
  });

  it('rejects amounts with more than two decimals', async () => {
    const { wallet } = await createFundedAgent(0);
    await expect(
      db.transaction((tx) =>
        ledger.creditFloatInTx(tx, {
          walletId: wallet.id,
          companyAccountId,
          amount: 10.005,
          externalReference: uniq('prec'),
        }),
      ),
    ).rejects.toBeInstanceOf(HttpException);
  });

  // ---------- agent top-up ----------
  it('top-up with promo: agent pays cash, rider gets full amount, promo expense is booked', async () => {
    const agent = await createFundedAgent(200);
    const rider = await createRiderWallet();
    const promoBefore = await revenueOf('promo_expense');

    const tx = await db.transaction((t) =>
      ledger.transferAgentFloatInTx(t, {
        agentWalletId: agent.wallet.id,
        targetWalletId: rider.wallet.id,
        amount: 100,
        promoDiscount: 2,
        externalReference: uniq('promo'),
        actorUserId: agent.user.id,
      }),
    );

    expect(tx.lines).toHaveLength(3);
    expect(await balanceOf(agent.wallet.id)).toBe(102); // 200 − 98 cash collected
    expect(await balanceOf(rider.wallet.id)).toBe(100);
    expect(toCents(await revenueOf('promo_expense'))).toBe(toCents(promoBefore) - 200);
    await assertWalletMatchesLedger(agent.wallet.id);
    await assertWalletMatchesLedger(rider.wallet.id);
  });

  it('rejects top-ups from a suspended agent and to an inactive rider', async () => {
    const agent = await createFundedAgent(50);
    const rider = await createRiderWallet();
    const run = () =>
      db.transaction((t) =>
        ledger.transferAgentFloatInTx(t, {
          agentWalletId: agent.wallet.id,
          targetWalletId: rider.wallet.id,
          amount: 10,
          externalReference: uniq('guard'),
          actorUserId: agent.user.id,
        }),
      );

    await db.orm.public.User.where({ id: rider.user.id }).update({ isActive: false });
    await expect(run()).rejects.toBeInstanceOf(HttpException);
    await db.orm.public.User.where({ id: rider.user.id }).update({ isActive: true });

    await db.orm.public.Agent.where({ id: agent.agent.id }).update({ status: 'suspended' });
    await expect(run()).rejects.toBeInstanceOf(HttpException);
    expect(await balanceOf(agent.wallet.id)).toBe(50);
  });

  it('rejects an agent top-up whose source is not an agent float', async () => {
    const rider = await createRiderWallet();
    await expect(
      db.transaction((t) =>
        ledger.transferAgentFloatInTx(t, {
          agentWalletId: rider.wallet.id,
          targetWalletId: rider.wallet.id,
          amount: 1,
          externalReference: uniq('not-agent'),
          actorUserId: 1,
        }),
      ),
    ).rejects.toBeInstanceOf(HttpException);
  });

  // ---------- concurrency (the lost-update bug) ----------
  it('20 parallel top-ups from one agent float: no lost updates, no overdraft, ledger matches', async () => {
    const agent = await createFundedAgent(100); // room for exactly 10 × 10
    const rider = await createRiderWallet();

    const results = await Promise.allSettled(
      Array.from({ length: 20 }, () =>
        db.transaction((t) =>
          ledger.transferAgentFloatInTx(t, {
            agentWalletId: agent.wallet.id,
            targetWalletId: rider.wallet.id,
            amount: 10,
            externalReference: uniq('par'),
            actorUserId: agent.user.id,
          }),
        ),
      ),
    );

    const ok = results.filter((r) => r.status === 'fulfilled').length;
    expect(ok).toBe(10);
    expect(await balanceOf(agent.wallet.id)).toBe(0);
    expect(await balanceOf(rider.wallet.id)).toBe(100);
    await assertWalletMatchesLedger(agent.wallet.id);
    await assertWalletMatchesLedger(rider.wallet.id);
  });

  // ---------- swap fee ----------
  it('captures a swap fee once: parallel captures for the same swap debit the wallet a single time', async () => {
    const rider = await createRiderWallet('50.00');
    const swap = await createSwapRow(rider.user.id);
    const revenueBefore = await revenueOf('swap_fees');

    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () =>
        db.transaction((t) =>
          ledger.captureSwapFeeInTx(t, { walletId: rider.wallet.id, amount: 12.5, swapTransactionId: swap.id }),
        ),
      ),
    );

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await balanceOf(rider.wallet.id)).toBe(37.5);
    expect(toCents(await revenueOf('swap_fees'))).toBe(toCents(revenueBefore) + 1250);
    await assertWalletMatchesLedger(rider.wallet.id, 50);
  });

  it('rolls back and leaves the balance untouched when the wallet cannot pay', async () => {
    const rider = await createRiderWallet('5.00');
    const swap = await createSwapRow(rider.user.id);

    await expect(
      db.transaction((t) =>
        ledger.captureSwapFeeInTx(t, { walletId: rider.wallet.id, amount: 50, swapTransactionId: swap.id }),
      ),
    ).rejects.toBeInstanceOf(HttpException);

    expect(await balanceOf(rider.wallet.id)).toBe(5);
    expect(await db.orm.public.LedgerLine.where({ walletId: rider.wallet.id }).all()).toHaveLength(0);
  });

  it('splits inclusive VAT out of the swap fee into tax_payable', async () => {
    process.env['SWAP_FEE_VAT_RATE_BPS'] = '1800';
    const rider = await createRiderWallet('20.00');
    const swap = await createSwapRow(rider.user.id);
    const revenueBefore = await revenueOf('swap_fees');
    const taxBefore = await revenueOf('tax_payable');

    const { ledgerTransaction } = await db.transaction((t) =>
      ledger.captureSwapFeeInTx(t, { walletId: rider.wallet.id, amount: 11.8, swapTransactionId: swap.id }),
    );

    expect(ledgerTransaction.lines).toHaveLength(3);
    expect(await balanceOf(rider.wallet.id)).toBe(8.2);
    expect(toCents(await revenueOf('swap_fees'))).toBe(toCents(revenueBefore) + 1000);
    expect(toCents(await revenueOf('tax_payable'))).toBe(toCents(taxBefore) + 180);
  });

  it('refunds a captured swap fee and can only do so once', async () => {
    const rider = await createRiderWallet('30.00');
    const swap = await createSwapRow(rider.user.id);
    const revenueBefore = await revenueOf('swap_fees');

    const capture = await db.transaction((t) =>
      ledger.captureSwapFeeInTx(t, { walletId: rider.wallet.id, amount: 10, swapTransactionId: swap.id }),
    );
    const refund = () =>
      db.transaction((t) => ledger.refundSwapFeeInTx(t, { swapTransactionId: swap.id, actorUserId: 1 }));

    const { ledgerTransaction: reversal, walletBalanceAfter } = await refund();
    expect(walletBalanceAfter).toBe(30);
    // The refund links to the capture it reverses; externalReference stays for counterparty references.
    expect(reversal.reversesTransactionId).toBe(capture.ledgerTransaction.id);
    expect(reversal.externalReference).toBeNull();
    expect(reversal.reference).toMatch(LEDGER_REFERENCE_PATTERN);
    expect(reversal.reference).not.toBe(capture.ledgerTransaction.reference);
    expect(toCents(await revenueOf('swap_fees'))).toBe(toCents(revenueBefore));
    await expect(refund()).rejects.toBeInstanceOf(ConflictException);
    await assertWalletMatchesLedger(rider.wallet.id, 30);
  });

  // ---------- forfeiture ----------
  it('forfeits a wallet balance to forfeited_balances with a ledger entry', async () => {
    const rider = await createRiderWallet('12.34');
    const before = await revenueOf('forfeited_balances');

    await db.transaction((t) =>
      ledger.forfeitWalletBalanceInTx(t, { walletId: rider.wallet.id, reason: 'erasure' }),
    );

    expect(await balanceOf(rider.wallet.id)).toBe(0);
    expect(toCents(await revenueOf('forfeited_balances'))).toBe(toCents(before) + 1234);
  });
});
