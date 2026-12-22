import { Injectable } from '@nestjs/common';
import { DEFAULT_CURRENCY } from '../config/default-currency.js';
import { fromCents, toCents } from '../ledger/money.js';
import { PrismaService } from '../prisma.service.js';
import { rangeEcho, rangeParams } from '../reconciliation/range-params.js';
import { ReconciliationService } from '../reconciliation/reconciliation.service.js';
import type { DashboardQueryDto } from './dashboard-query.dto.js';
import { INT, NUMERIC, TEXT_COL, TEXT_OR_NULL, atParam, intParam, type Db } from './dashboard-sql.js';
import { DASHBOARD_THRESHOLDS } from './dashboard-thresholds.js';
import { dashboardWindow, daysBefore, daysCovered, ratio, round, seriesDates } from './dashboard-window.js';
import { saleCollections } from './sale-collections.js';
import { swapOutcomes } from './swap-outcomes.js';

const sumCents = <T>(items: readonly T[], amount: (item: T) => number | string) =>
  items.reduce((sum, item) => sum + toCents(amount(item)), 0);

/**
 * Finance & agents tab: money in (swap fees, top-ups, bike sales), what it costs (refunds, promo,
 * commission), the cash agents hold, and whether the books agree. Revenue comes from the Revenue
 * page's own report, so the two never disagree.
 */
@Injectable()
export class DashboardFinanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reconciliation: ReconciliationService,
  ) {}

  private get db() {
    return this.prisma.db;
  }

  async finance(query: DashboardQueryDto) {
    const now = new Date();
    const window = dashboardWindow(query, now);
    const { from, to } = rangeParams(query);

    const [revenue, outcomes, topUps, agentReport, bikeSales, mismatchRows, live] = await Promise.all([
      this.reconciliation.swapRevenueDaily(query),
      swapOutcomes(this.db, query),
      this.db
        .query(
          this.db.raw.sql`
            SELECT COUNT(*)::int AS "count",
                   COALESCE(SUM(r."cashCollected"), 0) AS "cash",
                   COALESCE(SUM(r."walletCredit"), 0) AS "credit",
                   COALESCE(SUM(r."discountAmount"), 0) AS "promo",
                   COALESCE(SUM(r."taxAmount"), 0) AS "tax",
                   COALESCE(SUM(r."commissionAmount"), 0) AS "commission",
                   COUNT(DISTINCT COALESCE('u' || r."riderUserId"::text, 'o' || r."ownerId"::text))::int AS "customers"
              FROM "public"."AgentTopUpReceipt" r
             WHERE r."createdAt" >= ${from} AND r."createdAt" < ${to}`
            .returnsRow({
              count: INT,
              cash: NUMERIC,
              credit: NUMERIC,
              promo: NUMERIC,
              tax: NUMERIC,
              commission: NUMERIC,
              customers: INT,
            })
            .build(),
        )
        .first(),
      this.reconciliation.agentCommissions(query),
      saleCollections(this.db, query),
      // Per agent, as on the agent statement: cash on receipts must equal the float the top-ups took.
      this.db.query(
        this.db.raw.sql`
          SELECT a."id" AS "agentId",
                 a."name" AS "name",
                 COALESCE(rc."cash", 0) AS "receiptCash",
                 COALESCE(lg."cash", 0) AS "ledgerCash"
            FROM "public"."Agent" a
            LEFT JOIN "public"."Wallet" w ON w."agentId" = a."id"
            LEFT JOIN (SELECT r."agentId", SUM(r."cashCollected") AS "cash"
                         FROM "public"."AgentTopUpReceipt" r
                        WHERE r."createdAt" >= ${from} AND r."createdAt" < ${to}
                        GROUP BY r."agentId") rc ON rc."agentId" = a."id"
            LEFT JOIN (SELECT l."walletId", SUM(l."amount") AS "cash"
                         FROM "public"."LedgerLine" l
                         JOIN "public"."LedgerTransaction" t ON t."id" = l."transactionId"
                        WHERE t."kind" = 'agent_topup'
                          AND t."createdAt" >= ${from} AND t."createdAt" < ${to}
                        GROUP BY l."walletId") lg ON lg."walletId" = w."id"
           WHERE COALESCE(rc."cash", 0) <> COALESCE(lg."cash", 0)
           ORDER BY a."id"`
          .returnsRow({ agentId: INT, name: TEXT_COL, receiptCash: NUMERIC, ledgerCash: NUMERIC })
          .build(),
      ),
      query.live === false ? Promise.resolve(null) : this.live(this.db, now),
    ]);

    const start = window.from ?? outcomes.firstCompletedAt;
    const days = start ? daysCovered(start, window.asOf) : 1;

    const captured = sumCents(revenue.daily, (d) => d.feeRevenue);
    const vat = sumCents(revenue.daily, (d) => d.vat);
    const refunded = sumCents(revenue.daily, (d) => d.refundedRevenue);
    const refundedVat = sumCents(revenue.daily, (d) => d.refundedVat);
    const net = toCents(revenue.totals.netRevenue);
    const cash = toCents(topUps?.cash ?? 0);
    const commission = toCents(topUps?.commission ?? 0);

    // Every day of the period, as on the Overview, so a chart spaces days evenly (a day with no fees is 0).
    const revenueByDate = new Map(revenue.daily.map((day) => [day.date, day]));
    const dates = [...new Set([...seriesDates(start, window.asOf, window.timeZone), ...revenueByDate.keys()])].sort();
    const daily = dates.map((date) => ({
      date,
      netRevenue: revenueByDate.get(date)?.netRevenue ?? 0,
      refundedRevenue: revenueByDate.get(date)?.refundedRevenue ?? 0,
    }));

    const agents = agentReport.agents;
    const activeAgents = agents.filter((agent) => agent.status === 'active');
    const agentsWithTopUps = agents.filter((agent) => agent.topUps > 0).length;

    return {
      range: rangeEcho(query),
      timeZone: window.timeZone,
      generatedAt: now.toISOString(),
      days,
      currency: DEFAULT_CURRENCY,
      revenue: {
        /** Fees captured, net of VAT; refunds are subtracted in `net`. */
        captured: fromCents(captured),
        vat: fromCents(vat),
        refunded: fromCents(refunded),
        refundedVat: fromCents(refundedVat),
        net: fromCents(net),
        netVat: revenue.totals.netVat,
        swapsCaptured: revenue.daily.reduce((sum, d) => sum + d.swapsCaptured, 0),
        refunds: revenue.daily.reduce((sum, d) => sum + d.refunds, 0),
        refundRate: round(ratio(refunded, captured), 4),
        activeRiders: outcomes.activeRiders,
        perActiveRider: outcomes.activeRiders > 0 ? fromCents(Math.round(net / outcomes.activeRiders)) : null,
        perDay: fromCents(Math.round(net / days)),
      },
      daily,
      topUps: {
        count: topUps?.count ?? 0,
        cashCollected: fromCents(cash),
        walletCredit: fromCents(toCents(topUps?.credit ?? 0)),
        /** Discount on top-ups, paid by the company (promo expense). */
        promo: fromCents(toCents(topUps?.promo ?? 0)),
        tax: fromCents(toCents(topUps?.tax ?? 0)),
        commission: fromCents(commission),
        commissionShareOfCash: round(ratio(commission, cash), 4),
        customers: topUps?.customers ?? 0,
      },
      agents: {
        total: agents.length,
        active: activeAgents.length,
        withTopUps: agentsWithTopUps,
        /** Share of active agents with at least one top-up in the period. */
        activeRate: round(ratio(activeAgents.filter((agent) => agent.topUps > 0).length, activeAgents.length), 4),
        topUpsPerActiveAgentPerDay: round(ratio(agentReport.totals.topUps, agentsWithTopUps * days), 1),
        top: [...agents]
          .filter((agent) => agent.topUps > 0)
          .sort((a, b) => toCents(b.cashCollected) - toCents(a.cashCollected) || a.agentId - b.agentId)
          .slice(0, DASHBOARD_THRESHOLDS.listLimit),
        receiptMismatches: mismatchRows.map((row) => ({
          agentId: row.agentId,
          name: row.name,
          receiptCash: fromCents(toCents(row.receiptCash)),
          ledgerCash: fromCents(toCents(row.ledgerCash)),
        })),
      },
      bikeSales,
      live: live
        ? {
            ...live,
            /** Days of swap fees (VAT included) the prepaid balance covers at this period's pace. */
            prepaidDaysOfCover: round(
              ratio(toCents(live.balances.customerPrepaid) * days, captured + vat - refunded - refundedVat),
              1,
            ),
          }
        : null,
      thresholds: DASHBOARD_THRESHOLDS,
    };
  }

  /** Balances now, agents short of float, and ledger health (all history, so not in the period part). */
  private async live(db: Db, now: Date) {
    const lookback = DASHBOARD_THRESHOLDS.agentFloatLookbackDays;
    const [balances, companyAccounts, lowFloatRows, ledger, swapFeeMismatches] = await Promise.all([
      db
        .query(
          db.raw.sql`
            SELECT COALESCE(SUM(w."balance") FILTER (WHERE w."userId" IS NOT NULL), 0) AS "riders",
                   COALESCE(SUM(w."balance") FILTER (WHERE w."ownerId" IS NOT NULL), 0) AS "owners",
                   COALESCE(SUM(w."balance") FILTER (WHERE w."agentId" IS NOT NULL), 0) AS "agents"
              FROM "public"."Wallet" w`
            .returnsRow({ riders: NUMERIC, owners: NUMERIC, agents: NUMERIC })
            .build(),
        )
        .first(),
      db.orm.public.CompanyAccount.orderBy((account) => account.id.asc()).all(),
      // Float below one average day of the cash the agent collected over the lookback.
      db.query(
        db.raw.sql`
          SELECT a."id" AS "agentId",
                 a."name" AS "name",
                 a."phone" AS "phone",
                 COALESCE(w."balance", 0) AS "floatOnHand",
                 COALESCE(SUM(r."cashCollected"), 0) AS "cashCollected"
            FROM "public"."Agent" a
            LEFT JOIN "public"."Wallet" w ON w."agentId" = a."id"
            LEFT JOIN "public"."AgentTopUpReceipt" r
                   ON r."agentId" = a."id" AND r."createdAt" >= ${atParam(daysBefore(now, lookback))}
           WHERE a."status" = 'active'
           GROUP BY a."id", a."name", a."phone", w."balance"
          HAVING COALESCE(SUM(r."cashCollected"), 0) > 0
             AND COALESCE(w."balance", 0) * ${intParam(lookback)} < COALESCE(SUM(r."cashCollected"), 0)
           ORDER BY COALESCE(w."balance", 0) * ${intParam(lookback)} / COALESCE(SUM(r."cashCollected"), 0), a."id"`
          .returnsRow({
            agentId: INT,
            name: TEXT_COL,
            phone: TEXT_OR_NULL,
            floatOnHand: NUMERIC,
            cashCollected: NUMERIC,
          })
          .build(),
      ),
      this.reconciliation.summary(),
      this.reconciliation.swapFeeMismatches(),
    ]);

    const riders = toCents(balances?.riders ?? 0);
    const owners = toCents(balances?.owners ?? 0);
    return {
      balances: {
        /** Prepaid balance riders and fleets hold: owed to customers until spent on swaps. */
        customerPrepaid: fromCents(riders + owners),
        riderWallets: fromCents(riders),
        fleetWallets: fromCents(owners),
        agentFloat: fromCents(toCents(balances?.agents ?? 0)),
        companyAccounts: companyAccounts.map((account) => ({
          id: account.id,
          name: account.name,
          currency: account.currency,
          balance: fromCents(toCents(account.balance)),
        })),
      },
      lowFloatAgents: lowFloatRows.slice(0, DASHBOARD_THRESHOLDS.listLimit).map((row) => ({
        agentId: row.agentId,
        name: row.name,
        phone: row.phone,
        floatOnHand: fromCents(toCents(row.floatOnHand)),
        avgDailyCash: fromCents(Math.round(toCents(row.cashCollected) / lookback)),
      })),
      ledger: {
        healthy: ledger.healthy,
        unbalancedTransactions: ledger.unbalancedTransactions.length,
        accountsWithDrift: ledger.accountsWithDrift.length,
        drift: ledger.totals.drift,
        /** Swaps marked paid with no fee in the ledger, or the reverse. */
        swapFeeMismatches: swapFeeMismatches.length,
      },
    };
  }
}
