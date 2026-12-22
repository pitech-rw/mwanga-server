import { Injectable, NotFoundException } from '@nestjs/common';
import { param } from '@prisma/orm-postgres/relational-core/expression';
import { DEFAULT_CURRENCY } from '../config/default-currency.js';
import { fromCents, toCents } from '../ledger/money.js';
import { DEFAULT_REVENUE_ACCOUNT_CODE, TAX_PAYABLE_ACCOUNT_CODE } from '../ledger/ledger.types.js';
import { PrismaService } from '../prisma.service.js';
import { INT4, TEXT, rangeEcho, rangeParams } from './range-params.js';
import type { ReconciliationRangeQueryDto, SwapRevenueQueryDto } from './reconciliation-range.dto.js';

type AccountKind = 'wallet' | 'company' | 'revenue';

/**
 * Reconciliation reports. Sums run in Postgres (GROUP BY), so memory and response time stay flat as
 * the ledger grows: only per-account, per-kind or per-day totals cross the wire, never ledger lines.
 */
@Injectable()
export class ReconciliationService {
  constructor(private readonly prisma: PrismaService) {}

  private get db() {
    return this.prisma.db;
  }

  private get orm() {
    return this.prisma.db.orm.public;
  }

  async summary() {
    const [netRows, unbalancedRows, wallets, companies, revenues] = await Promise.all([
      // Every account kind uses the same sign: credit increases the cached balance, debit decreases it.
      this.db.query(
        this.db.raw.sql`
          SELECT CASE
                   WHEN l."walletId" IS NOT NULL THEN 'wallet'
                   WHEN l."companyAccountId" IS NOT NULL THEN 'company'
                   ELSE 'revenue'
                 END AS "kind",
                 COALESCE(l."walletId", l."companyAccountId", l."revenueAccountId") AS "id",
                 SUM(CASE WHEN l."direction" = 'credit' THEN l."amount" ELSE -l."amount" END) AS "net"
            FROM "public"."LedgerLine" l
           GROUP BY 1, 2`
          .returnsRow({ kind: 'pg/text@1', id: 'pg/int4@1', net: 'pg/numeric@1' })
          .build(),
      ),
      this.db.query(
        this.db.raw.sql`
          SELECT l."transactionId" AS "transactionId",
                 COALESCE(SUM(l."amount") FILTER (WHERE l."direction" = 'debit'), 0) AS "debit",
                 COALESCE(SUM(l."amount") FILTER (WHERE l."direction" = 'credit'), 0) AS "credit"
            FROM "public"."LedgerLine" l
           GROUP BY l."transactionId"
          HAVING COALESCE(SUM(l."amount") FILTER (WHERE l."direction" = 'debit'), 0)
              <> COALESCE(SUM(l."amount") FILTER (WHERE l."direction" = 'credit'), 0)
           ORDER BY l."transactionId"`
          .returnsRow({ transactionId: 'pg/int4@1', debit: 'pg/numeric@1', credit: 'pg/numeric@1' })
          .build(),
      ),
      this.orm.Wallet.all(),
      this.orm.CompanyAccount.all(),
      this.orm.RevenueAccount.all(),
    ]);

    const net = new Map<string, number>(netRows.map((row) => [`${row.kind}:${row.id}`, toCents(row.net)]));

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
      const ledger = net.get(`${account.kind satisfies AccountKind}:${account.id}`) ?? 0;
      return {
        ...account,
        cached: fromCents(account.cached),
        ledger: fromCents(ledger),
        drift: fromCents(account.cached - ledger),
      };
    });

    const unbalancedTransactions = unbalancedRows.map((row) => ({
      transactionId: row.transactionId,
      debit: fromCents(toCents(row.debit)),
      credit: fromCents(toCents(row.credit)),
    }));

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

    const { from, to } = rangeParams(range);
    const [movements, receiptTotals] = await Promise.all([
      this.db.query(
        this.db.raw.sql`
          SELECT t."kind"::text AS "kind",
                 l."direction"::text AS "direction",
                 SUM(l."amount") AS "total"
            FROM "public"."LedgerLine" l
            JOIN "public"."LedgerTransaction" t ON t."id" = l."transactionId"
           WHERE l."walletId" = ${param(agent.wallet.id, INT4)}
             AND t."createdAt" >= ${from}
             AND t."createdAt" < ${to}
           GROUP BY 1, 2`
          .returnsRow({ kind: 'pg/text@1', direction: 'pg/text@1', total: 'pg/numeric@1' })
          .build(),
      ),
      this.db
        .query(
          this.db.raw.sql`
            SELECT COUNT(*)::int AS "count",
                   COALESCE(SUM(r."cashCollected"), 0) AS "cash",
                   COALESCE(SUM(r."walletCredit"), 0) AS "credit",
                   COALESCE(SUM(r."discountAmount"), 0) AS "promo",
                   COALESCE(SUM(r."commissionAmount"), 0) AS "commission"
              FROM "public"."AgentTopUpReceipt" r
             WHERE r."agentId" = ${param(agentId, INT4)}
               AND r."createdAt" >= ${from}
               AND r."createdAt" < ${to}`
            .returnsRow({
              count: 'pg/int4@1',
              cash: 'pg/numeric@1',
              credit: 'pg/numeric@1',
              promo: 'pg/numeric@1',
              commission: 'pg/numeric@1',
            })
            .build(),
        )
        .first(),
    ]);

    let floatBought = 0;
    let cashCollected = 0;
    let commissionEarned = 0;
    let other = 0;
    for (const row of movements) {
      const cents = toCents(row.total);
      const signed = row.direction === 'credit' ? cents : -cents;
      if (row.kind === 'float_topup') {
        floatBought += cents;
      } else if (row.kind === 'agent_topup') {
        cashCollected += cents;
      } else if (row.kind === 'agent_commission') {
        commissionEarned += signed;
      } else {
        other += signed;
      }
    }

    const receiptCash = toCents(receiptTotals?.cash ?? 0);
    const walletCredit = toCents(receiptTotals?.credit ?? 0);
    const promo = toCents(receiptTotals?.promo ?? 0);
    const receiptCommission = toCents(receiptTotals?.commission ?? 0);
    const onHand = toCents(agent.wallet.balance);
    const unrangedBought = !range.from && !range.to;

    return {
      agent: { id: agent.id, name: agent.name, status: agent.status },
      range: rangeEcho(range),
      currency: agent.wallet.currency,
      floatBought: fromCents(floatBought),
      cashCollectedLedger: fromCents(cashCollected),
      cashCollectedReceipts: fromCents(receiptCash),
      walletCreditIssued: fromCents(walletCredit),
      promoAbsorbedByCompany: fromCents(promo),
      commissionEarnedLedger: fromCents(commissionEarned),
      commissionOnReceipts: fromCents(receiptCommission),
      otherMovements: fromCents(other),
      floatOnHand: fromCents(onHand),
      receiptCount: receiptTotals?.count ?? 0,
      // Receipts (what the agent was told to collect) must equal what left the agent float.
      receiptsMatchLedger: receiptCash === cashCollected,
      // Commission recorded on receipts must equal what was credited to the agent float.
      commissionMatchesLedger: receiptCommission === commissionEarned,
      // Only meaningful over the full history (no range).
      reconciled: unrangedBought
        ? floatBought - cashCollected + commissionEarned + other === onHand
        : null,
    };
  }

  /**
   * Commission paid per agent over `[from, to)`, from their top-up receipts. Every agent is listed;
   * agents with no top-ups in the range show zeros.
   */
  async agentCommissions(range: ReconciliationRangeQueryDto) {
    const { from, to } = rangeParams(range);
    const rows = await this.db.query(
      this.db.raw.sql`
        SELECT a."id" AS "agentId",
               a."name" AS "name",
               a."status" AS "status",
               COALESCE(w."currency", ${param(DEFAULT_CURRENCY, TEXT)}) AS "currency",
               COALESCE(w."balance", 0) AS "floatOnHand",
               COUNT(r."id")::int AS "topUps",
               COALESCE(SUM(r."cashCollected"), 0) AS "cashCollected",
               COALESCE(SUM(r."commissionAmount"), 0) AS "commission"
          FROM "public"."Agent" a
          LEFT JOIN "public"."Wallet" w ON w."agentId" = a."id"
          LEFT JOIN "public"."AgentTopUpReceipt" r
                 ON r."agentId" = a."id"
                AND r."createdAt" >= ${from}
                AND r."createdAt" < ${to}
         GROUP BY a."id", a."name", a."status", w."currency", w."balance"
         ORDER BY "commission" DESC, a."id"`
        .returnsRow({
          agentId: 'pg/int4@1',
          name: 'pg/text@1',
          status: 'pg/text@1',
          currency: 'pg/text@1',
          floatOnHand: 'pg/numeric@1',
          topUps: 'pg/int4@1',
          cashCollected: 'pg/numeric@1',
          commission: 'pg/numeric@1',
        })
        .build(),
    );

    const agents = rows.map((row) => ({
      agentId: row.agentId,
      name: row.name,
      status: row.status,
      currency: row.currency,
      topUps: row.topUps,
      cashCollected: fromCents(toCents(row.cashCollected)),
      commission: fromCents(toCents(row.commission)),
      floatOnHand: fromCents(toCents(row.floatOnHand)),
    }));

    return {
      range: rangeEcho(range),
      currency: DEFAULT_CURRENCY,
      totals: {
        agents: agents.filter((a) => a.topUps > 0).length,
        topUps: agents.reduce((sum, a) => sum + a.topUps, 0),
        cashCollected: fromCents(agents.reduce((sum, a) => sum + toCents(a.cashCollected), 0)),
        commission: fromCents(agents.reduce((sum, a) => sum + toCents(a.commission), 0)),
      },
      agents,
    };
  }

  /**
   * Daily swap revenue in `[from, to)`; days are counted in `tz` (default UTC). `mismatches` covers all
   * history, not the range.
   */
  async swapRevenue(range: SwapRevenueQueryDto) {
    const [report, mismatches] = await Promise.all([this.swapRevenueDaily(range), this.swapFeeMismatches()]);
    return { ...report, mismatches };
  }

  /** `swapRevenue` without the mismatch check, so its cost follows the range rather than all history. */
  async swapRevenueDaily(range: SwapRevenueQueryDto) {
    const timeZone = range.tz ?? 'UTC';
    const [revenue, tax] = await Promise.all([
      this.orm.RevenueAccount.where({ code: DEFAULT_REVENUE_ACCOUNT_CODE }).first(),
      this.orm.RevenueAccount.where({ code: TAX_PAYABLE_ACCOUNT_CODE }).first(),
    ]);
    // No such account: match no line (ids are positive).
    const revenueId = param(revenue?.id ?? -1, INT4);
    const taxId = param(tax?.id ?? -1, INT4);
    const { from, to } = rangeParams(range);

    const dayRows = await this.db.query(
      this.db.raw.sql`
        SELECT to_char(t."createdAt" AT TIME ZONE ${param(timeZone, TEXT)}, 'YYYY-MM-DD') AS "date",
               t."kind"::text AS "kind",
               COUNT(DISTINCT t."id")::int AS "count",
               COALESCE(SUM(l."amount") FILTER (WHERE l."revenueAccountId" = ${revenueId}), 0) AS "revenue",
               COALESCE(SUM(l."amount") FILTER (WHERE l."revenueAccountId" = ${taxId}), 0) AS "vat"
          FROM "public"."LedgerTransaction" t
          LEFT JOIN "public"."LedgerLine" l ON l."transactionId" = t."id"
         WHERE t."kind" IN ('swap_fee', 'swap_refund')
           AND t."createdAt" >= ${from}
           AND t."createdAt" < ${to}
         GROUP BY 1, 2
         ORDER BY 1`
        .returnsRow({
          date: 'pg/text@1',
          kind: 'pg/text@1',
          count: 'pg/int4@1',
          revenue: 'pg/numeric@1',
          vat: 'pg/numeric@1',
        })
        .build(),
    );

    const days = new Map<
      string,
      { captured: number; vat: number; refunded: number; refundedVat: number; swaps: number; refunds: number }
    >();
    for (const row of dayRows) {
      const day = days.get(row.date) ?? { captured: 0, vat: 0, refunded: 0, refundedVat: 0, swaps: 0, refunds: 0 };
      days.set(row.date, day);
      if (row.kind === 'swap_fee') {
        day.captured += toCents(row.revenue);
        day.vat += toCents(row.vat);
        day.swaps += row.count;
      } else {
        day.refunded += toCents(row.revenue);
        day.refundedVat += toCents(row.vat);
        day.refunds += row.count;
      }
    }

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
      range: rangeEcho(range),
      timeZone,
      daily,
      totals: {
        netRevenue: fromCents(daily.reduce((s, d) => s + toCents(d.netRevenue), 0)),
        netVat: fromCents(daily.reduce((s, d) => s + toCents(d.netVat), 0)),
      },
    };
  }

  /** Over all history, not a range: a swap marked paid with no fee transaction (or the reverse). */
  async swapFeeMismatches() {
    const rows = await this.db.query(
      this.db.raw.sql`
        SELECT s."id" AS "swapId",
               s."status"::text AS "status",
               s."paymentStatus"::text AS "paymentStatus",
               s."fee" AS "fee",
               f."swapId" IS NOT NULL AS "hasFeeLedgerTransaction"
          FROM "public"."SwapTransaction" s
          LEFT JOIN (
                 SELECT DISTINCT t."swapTransactionId" AS "swapId"
                   FROM "public"."LedgerTransaction" t
                  WHERE t."kind" = 'swap_fee' AND t."swapTransactionId" IS NOT NULL
               ) f ON f."swapId" = s."id"
         WHERE ((s."paymentStatus" = 'reversed' OR (s."paymentStatus" = 'captured' AND s."fee" > 0))
                AND f."swapId" IS NULL)
            OR (s."paymentStatus" = 'pending' AND f."swapId" IS NOT NULL)
         ORDER BY s."id"`
        .returnsRow({
          swapId: 'pg/int4@1',
          status: 'pg/text@1',
          paymentStatus: 'pg/text@1',
          fee: 'pg/numeric@1',
          hasFeeLedgerTransaction: 'pg/bool@1',
        })
        .build(),
    );

    return rows.map((row) => ({
      swapId: row.swapId,
      status: row.status,
      paymentStatus: row.paymentStatus,
      fee: Number(row.fee),
      hasFeeLedgerTransaction: row.hasFeeLedgerTransaction,
    }));
  }
}
