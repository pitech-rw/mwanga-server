import { Injectable, NotFoundException } from '@nestjs/common';
import { fromCents, toCents } from '../ledger/money.js';
import { DEFAULT_REVENUE_ACCOUNT_CODE, TAX_PAYABLE_ACCOUNT_CODE } from '../ledger/ledger.types.js';
import { PrismaService } from '../prisma.service.js';
import type { ReconciliationRangeQueryDto } from './reconciliation-range.dto.js';

type AccountKind = 'wallet' | 'company' | 'revenue';

function signed(direction: string, amount: unknown): number {
  return (direction === 'credit' ? 1 : -1) * toCents(amount as string);
}

function inRange(date: Date, range: ReconciliationRangeQueryDto): boolean {
  if (range.from && date < new Date(range.from)) {
    return false;
  }
  if (range.to && date >= new Date(range.to)) {
    return false;
  }
  return true;
}

@Injectable()
export class ReconciliationService {
  constructor(private readonly prisma: PrismaService) {}

  private get orm() {
    return this.prisma.db.orm.public;
  }

  async summary() {
    const [lines, wallets, companies, revenues] = await Promise.all([
      this.orm.LedgerLine.all(),
      this.orm.Wallet.all(),
      this.orm.CompanyAccount.all(),
      this.orm.RevenueAccount.all(),
    ]);

    // Every account kind uses the same sign: credit increases the cached balance, debit decreases it.
    const net = new Map<string, number>();
    const perTx = new Map<number, { debit: number; credit: number }>();
    for (const line of lines) {
      const kind: AccountKind =
        line.walletId != null ? 'wallet' : line.companyAccountId != null ? 'company' : 'revenue';
      const id = (line.walletId ?? line.companyAccountId ?? line.revenueAccountId)!;
      const key = `${kind}:${id}`;
      net.set(key, (net.get(key) ?? 0) + signed(line.direction, line.amount));

      const totals = perTx.get(line.transactionId) ?? { debit: 0, credit: 0 };
      totals[line.direction] += toCents(line.amount);
      perTx.set(line.transactionId, totals);
    }

    const accounts = [
      ...wallets.map((w) => ({
        kind: 'wallet' as const,
        id: w.id,
        label: w.agentId != null ? `agent float #${w.agentId}` : w.ownerId != null ? `owner wallet #${w.ownerId}` : `rider wallet (user #${w.userId})`,
        currency: w.currency,
        cached: toCents(w.balance),
      })),
      ...companies.map((c) => ({
        kind: 'company' as const,
        id: c.id,
        label: c.name,
        currency: c.currency,
        cached: toCents(c.balance),
      })),
      ...revenues.map((r) => ({
        kind: 'revenue' as const,
        id: r.id,
        label: `${r.code} (${r.kind})`,
        currency: r.currency,
        cached: toCents(r.balance),
      })),
    ].map((account) => {
      const ledger = net.get(`${account.kind}:${account.id}`) ?? 0;
      return {
        ...account,
        cached: fromCents(account.cached),
        ledger: fromCents(ledger),
        drift: fromCents(account.cached - ledger),
      };
    });

    const unbalancedTransactions = [...perTx.entries()]
      .filter(([, t]) => t.debit !== t.credit)
      .map(([transactionId, t]) => ({ transactionId, debit: fromCents(t.debit), credit: fromCents(t.credit) }));

    const driftTotal = accounts.reduce((sum, a) => sum + toCents(a.drift), 0);
    const ledgerTotal = accounts.reduce((sum, a) => sum + toCents(a.ledger), 0);
    const cachedTotal = accounts.reduce((sum, a) => sum + toCents(a.cached), 0);

    return {
      generatedAt: new Date().toISOString(),
      healthy: unbalancedTransactions.length === 0 && ledgerTotal === 0,
      totals: {
        cached: fromCents(cachedTotal),
        ledger: fromCents(ledgerTotal),
        drift: fromCents(driftTotal),
      },
      accountsWithDrift: accounts.filter((a) => a.drift !== 0),
      unbalancedTransactions,
      accounts,
    };
  }

  async agentStatement(agentId: number, range: ReconciliationRangeQueryDto) {
    const agent = await this.orm.Agent.include('wallet').first({ id: agentId });
    if (!agent) {
      throw new NotFoundException(`Agent with id ${agentId} not found`);
    }
    if (!agent.wallet) {
      throw new NotFoundException(`Agent ${agentId} has no float wallet`);
    }

    const [lines, receipts] = await Promise.all([
      this.orm.LedgerLine.where({ walletId: agent.wallet.id }).all(),
      this.orm.AgentTopUpReceipt.where({ agentId }).all(),
    ]);

    const txIds = [...new Set(lines.map((l) => l.transactionId))];
    const txs = (
      await Promise.all(txIds.map((id) => this.orm.LedgerTransaction.first({ id })))
    ).filter((t) => t != null);
    const txById = new Map(txs.map((t) => [t.id, t]));

    let floatBought = 0;
    let cashCollected = 0;
    let other = 0;
    for (const line of lines) {
      const tx = txById.get(line.transactionId);
      if (!tx || !inRange(tx.createdAt, range)) {
        continue;
      }
      if (tx.kind === 'float_topup') {
        floatBought += toCents(line.amount);
      } else if (tx.kind === 'agent_topup') {
        cashCollected += toCents(line.amount);
      } else {
        other += signed(line.direction, line.amount);
      }
    }

    const scoped = receipts.filter((r) => inRange(r.createdAt, range));
    const receiptCash = scoped.reduce((s, r) => s + toCents(r.cashCollected), 0);
    const walletCredit = scoped.reduce((s, r) => s + toCents(r.walletCredit), 0);
    const promo = scoped.reduce((s, r) => s + toCents(r.discountAmount), 0);
    const onHand = toCents(agent.wallet.balance);
    const unrangedBought = !range.from && !range.to;

    return {
      agent: { id: agent.id, name: agent.name, status: agent.status },
      range: { from: range.from ?? null, to: range.to ?? null },
      floatBought: fromCents(floatBought),
      cashCollectedLedger: fromCents(cashCollected),
      cashCollectedReceipts: fromCents(receiptCash),
      walletCreditIssued: fromCents(walletCredit),
      promoAbsorbedByCompany: fromCents(promo),
      otherMovements: fromCents(other),
      floatOnHand: fromCents(onHand),
      receiptCount: scoped.length,
      // Receipts (what the agent was told to collect) must equal what left the agent float.
      receiptsMatchLedger: receiptCash === cashCollected,
      // Only meaningful over the full history (no range).
      reconciled: unrangedBought ? floatBought - cashCollected + other === onHand : null,
    };
  }

  async swapRevenue(range: ReconciliationRangeQueryDto) {
    const [txs, swaps] = await Promise.all([
      this.orm.LedgerTransaction.include('lines').all(),
      this.orm.SwapTransaction.all(),
    ]);
    const revenue = await this.orm.RevenueAccount.where({ code: DEFAULT_REVENUE_ACCOUNT_CODE }).first();
    const tax = await this.orm.RevenueAccount.where({ code: TAX_PAYABLE_ACCOUNT_CODE }).first();

    const days = new Map<
      string,
      { captured: number; vat: number; refunded: number; refundedVat: number; swaps: number; refunds: number }
    >();
    const bucket = (date: Date) => {
      const key = date.toISOString().slice(0, 10);
      const row = days.get(key) ?? { captured: 0, vat: 0, refunded: 0, refundedVat: 0, swaps: 0, refunds: 0 };
      days.set(key, row);
      return row;
    };

    const feeTxSwapIds = new Set<number>();
    for (const tx of txs) {
      if (tx.kind !== 'swap_fee' && tx.kind !== 'swap_refund') {
        continue;
      }
      if (tx.kind === 'swap_fee' && tx.swapTransactionId != null) {
        feeTxSwapIds.add(tx.swapTransactionId);
      }
      if (!inRange(tx.createdAt, range)) {
        continue;
      }
      const row = bucket(tx.createdAt);
      const revenueCents = tx.lines
        .filter((l) => l.revenueAccountId === revenue?.id)
        .reduce((s, l) => s + toCents(l.amount), 0);
      const vatCents = tx.lines
        .filter((l) => tax != null && l.revenueAccountId === tax.id)
        .reduce((s, l) => s + toCents(l.amount), 0);
      if (tx.kind === 'swap_fee') {
        row.captured += revenueCents;
        row.vat += vatCents;
        row.swaps += 1;
      } else {
        row.refunded += revenueCents;
        row.refundedVat += vatCents;
        row.refunds += 1;
      }
    }

    const mismatches = swaps
      .filter((swap) => {
        const hasFeeTx = feeTxSwapIds.has(swap.id);
        const paidFee = swap.paymentStatus === 'captured' && Number(swap.fee) > 0;
        const wasPaid = swap.paymentStatus === 'reversed' || paidFee;
        return (wasPaid && !hasFeeTx) || (hasFeeTx && swap.paymentStatus === 'pending');
      })
      .map((swap) => ({
        swapId: swap.id,
        status: swap.status,
        paymentStatus: swap.paymentStatus,
        fee: Number(swap.fee),
        hasFeeLedgerTransaction: feeTxSwapIds.has(swap.id),
      }));

    const daily = [...days.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, d]) => ({
        date,
        swapsCaptured: d.swaps,
        feeRevenue: fromCents(d.captured),
        vat: fromCents(d.vat),
        refundedRevenue: fromCents(d.refunded),
        refundedVat: fromCents(d.refundedVat),
        refunds: d.refunds,
        netRevenue: fromCents(d.captured - d.refunded),
        netVat: fromCents(d.vat - d.refundedVat),
      }));

    return {
      range: { from: range.from ?? null, to: range.to ?? null },
      daily,
      totals: {
        netRevenue: fromCents(daily.reduce((s, d) => s + toCents(d.netRevenue), 0)),
        netVat: fromCents(daily.reduce((s, d) => s + toCents(d.netVat), 0)),
      },
      mismatches,
    };
  }
}
