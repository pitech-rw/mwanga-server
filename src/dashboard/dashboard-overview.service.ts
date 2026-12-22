import { Injectable } from '@nestjs/common';
import { BATTERY_STATUS_NON_ASSIGNABLE } from '../batteries/battery-status.js';
import { DEFAULT_CURRENCY } from '../config/default-currency.js';
import { OPEN_INCIDENT_STATUSES } from '../incidents/incident.constants.js';
import { PrismaService } from '../prisma.service.js';
import { rangeEcho, rangeParams } from '../reconciliation/range-params.js';
import { ReconciliationService } from '../reconciliation/reconciliation.service.js';
import { OPEN_SWAP_STATUSES } from '../swaps/swap-state-machine.js';
import type { DashboardAccess, DashboardQueryDto } from './dashboard-query.dto.js';
import { INT, TEXT_COL, TIMESTAMP, TIMESTAMP_OR_NULL, csvParam, textParam } from './dashboard-sql.js';
import { DASHBOARD_THRESHOLDS } from './dashboard-thresholds.js';
import {
  dashboardWindow,
  daysCovered,
  minutesBefore,
  minutesBetween,
  ratio,
  round,
  seriesDates,
} from './dashboard-window.js';
import { stationStock } from './station-stock.js';
import { swapOutcomes } from './swap-outcomes.js';

/**
 * Overview tab: the North Star (completed swaps per day), its demand and supply inputs, and what needs
 * attention now.
 */
@Injectable()
export class DashboardOverviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reconciliation: ReconciliationService,
  ) {}

  private get db() {
    return this.prisma.db;
  }

  async overview(query: DashboardQueryDto, access: DashboardAccess) {
    const now = new Date();
    const window = dashboardWindow(query, now);
    const { from, to } = rangeParams(query);
    const tz = textParam(window.timeZone);

    const [outcomes, dailyRows, hourlyRows, revenue, live] = await Promise.all([
      swapOutcomes(this.db, query),
      this.db.query(
        this.db.raw.sql`
          SELECT to_char(s."completedAt" AT TIME ZONE ${tz}, 'YYYY-MM-DD') AS "date",
                 COUNT(*)::int AS "completed",
                 COUNT(DISTINCT s."userId")::int AS "riders"
            FROM "public"."SwapTransaction" s
           WHERE s."completedAt" >= ${from} AND s."completedAt" < ${to}
           GROUP BY 1
           ORDER BY 1`
          .returnsRow({ date: TEXT_COL, completed: INT, riders: INT })
          .build(),
      ),
      this.db.query(
        this.db.raw.sql`
          SELECT EXTRACT(HOUR FROM s."completedAt" AT TIME ZONE ${tz})::int AS "hour",
                 COUNT(*)::int AS "completed"
            FROM "public"."SwapTransaction" s
           WHERE s."completedAt" >= ${from} AND s."completedAt" < ${to}
           GROUP BY 1
           ORDER BY 1`
          .returnsRow({ hour: INT, completed: INT })
          .build(),
      ),
      access.money ? this.reconciliation.swapRevenueDaily(query) : Promise.resolve(null),
      query.live === false ? Promise.resolve(null) : this.live(now),
    ]);

    const start = window.from ?? outcomes.firstCompletedAt;
    const days = start ? daysCovered(start, window.asOf) : 1;

    const swapsByDate = new Map(dailyRows.map((row) => [row.date, row]));
    const revenueByDate = new Map((revenue?.daily ?? []).map((day) => [day.date, day.netRevenue]));
    const dates = seriesDates(start, window.asOf, window.timeZone);
    const daily = dates.map((date) => ({
      date,
      completed: swapsByDate.get(date)?.completed ?? 0,
      riders: swapsByDate.get(date)?.riders ?? 0,
      netRevenue: revenue ? (revenueByDate.get(date) ?? 0) : null,
    }));

    const swapsByHour = new Map(hourlyRows.map((row) => [row.hour, row.completed]));
    const hourly = Array.from({ length: 24 }, (_, hour) => ({ hour, completed: swapsByHour.get(hour) ?? 0 }));

    return {
      range: rangeEcho(query),
      timeZone: window.timeZone,
      generatedAt: now.toISOString(),
      days,
      currency: DEFAULT_CURRENCY,
      swaps: {
        completed: outcomes.completed,
        refunded: outcomes.refunded,
        failed: outcomes.failed,
        cancelled: outcomes.cancelled,
        completionRate: outcomes.completionRate,
        perDay: round(outcomes.completed / days, 1),
        activeRiders: outcomes.activeRiders,
        perActiveRiderPerDay: round(ratio(outcomes.completed, outcomes.activeRiders * days)),
        avgSocDelivered: outcomes.avgSocDelivered,
        avgKwhDelivered: outcomes.avgKwhDelivered,
        kwhCoverage: outcomes.kwhCoverage,
        medianMinutesToComplete: outcomes.medianMinutesToComplete,
      },
      // Same SQL as the Revenue page, so the two always agree.
      revenue: revenue
        ? {
            netRevenue: revenue.totals.netRevenue,
            netVat: revenue.totals.netVat,
            perSwap: round(ratio(revenue.totals.netRevenue, outcomes.completed)),
          }
        : null,
      daily,
      hourly,
      live,
      thresholds: DASHBOARD_THRESHOLDS,
    };
  }

  /**
   * State now: pack readiness, stuck packs and swaps, and open incidents. Ledger health is on the Finance
   * tab only: it reads the whole ledger, which is too slow for the landing page.
   */
  private async live(now: Date) {
    const openSwapStatuses = csvParam(OPEN_SWAP_STATUSES);
    const openIncidentStatuses = csvParam(OPEN_INCIDENT_STATUSES);
    const [stock, statusRows, openSwaps, incidents] = await Promise.all([
      stationStock(this.db, now),
      this.db.query(
        this.db.raw.sql`
          SELECT b."status"::text AS "status", COUNT(*)::int AS "count"
            FROM "public"."Battery" b
           GROUP BY 1`
          .returnsRow({ status: TEXT_COL, count: INT })
          .build(),
      ),
      this.db.query(
        this.db.raw.sql`
          SELECT s."id" AS "swapId",
                 s."status"::text AS "status",
                 s."stationId" AS "stationId",
                 st."name" AS "stationName",
                 s."createdAt" AS "openedAt"
            FROM "public"."SwapTransaction" s
            JOIN "public"."Station" st ON st."id" = s."stationId"
           WHERE s."status"::text = ANY(string_to_array(${openSwapStatuses}, ','))
           ORDER BY s."createdAt", s."id"`
          .returnsRow({ swapId: INT, status: TEXT_COL, stationId: INT, stationName: TEXT_COL, openedAt: TIMESTAMP })
          .build(),
      ),
      this.db
        .query(
          this.db.raw.sql`
            SELECT COUNT(*)::int AS "open", MIN(i."createdAt") AS "oldestAt"
              FROM "public"."Incident" i
             WHERE i."status"::text = ANY(string_to_array(${openIncidentStatuses}, ','))`
            .returnsRow({ open: INT, oldestAt: TIMESTAMP_OR_NULL })
            .build(),
        )
        .first(),
    ]);

    const activeStations = stock.filter((station) => station.status === 'active');
    const ready = activeStations.reduce((sum, s) => sum + s.ready, 0);
    const charging = activeStations.reduce((sum, s) => sum + s.charging, 0);
    const byStatus = new Map(statusRows.map((row) => [row.status, row.count]));
    const staleSince = minutesBefore(now, DASHBOARD_THRESHOLDS.staleOpenSwapMinutes);
    const staleSwaps = openSwaps.filter((swap) => swap.openedAt.getTime() < staleSince.getTime());

    return {
      packs: {
        ready,
        charging,
        staleCharging: activeStations.reduce((sum, s) => sum + s.staleCharging, 0),
        /** ready ÷ (ready + charging) at active stations. */
        readiness: round(ratio(ready, ready + charging), 4),
        outOfService: Object.fromEntries(
          BATTERY_STATUS_NON_ASSIGNABLE.map((status) => [status, byStatus.get(status) ?? 0]),
        ),
      },
      lowStockStations: activeStations
        .filter((station) => station.ready < DASHBOARD_THRESHOLDS.lowStockReadyPacks)
        .map(({ stationId, code, name, ready: r, charging: c, staleCharging }) => ({
          stationId,
          code,
          name,
          ready: r,
          charging: c,
          staleCharging,
        })),
      staleChargingStations: stock
        .filter((station) => station.staleCharging > 0)
        .sort((a, b) => b.staleCharging - a.staleCharging)
        .map(({ stationId, code, name, staleCharging }) => ({ stationId, code, name, staleCharging })),
      openSwaps: {
        open: openSwaps.length,
        stale: staleSwaps.length,
        staleSwaps: staleSwaps.slice(0, DASHBOARD_THRESHOLDS.listLimit).map((swap) => ({
          ...swap,
          minutesOpen: minutesBetween(swap.openedAt, now),
        })),
      },
      openIncidents: { open: incidents?.open ?? 0, oldestAt: incidents?.oldestAt ?? null },
    };
  }
}
