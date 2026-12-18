import { Injectable } from '@nestjs/common';
import { BATTERY_STATUS_NON_ASSIGNABLE } from '../batteries/battery-status.js';
import { DEFAULT_CURRENCY } from '../config/default-currency.js';
import { DEFAULT_REVENUE_ACCOUNT_CODE } from '../ledger/ledger.types.js';
import { fromCents, toCents } from '../ledger/money.js';
import { PrismaService } from '../prisma.service.js';
import { rangeEcho, rangeParams } from '../reconciliation/range-params.js';
import type { DashboardAccess, DashboardQueryDto } from './dashboard-query.dto.js';
import {
  FLOAT_OR_NULL,
  INT,
  INT_OR_NULL,
  NUMERIC,
  TEXT_COL,
  TEXT_OR_NULL,
  TIMESTAMP_OR_NULL,
  intParam,
  csvParam,
  type Db,
} from './dashboard-sql.js';
import { DASHBOARD_THRESHOLDS } from './dashboard-thresholds.js';
import { dashboardWindow, daysCovered, ratio, round } from './dashboard-window.js';
import { stationStock } from './station-stock.js';

export const SOH_BUCKETS = ['90plus', '80to89', '70to79', 'under70'] as const;
export const CYCLE_BUCKETS = ['0to99', '100to249', '250to499', '500to999', '1000plus'] as const;

/** Stations & batteries tab: supply. Throughput and service per station, and the health of the pack fleet. */
@Injectable()
export class DashboardStationsService {
  constructor(private readonly prisma: PrismaService) {}

  private get db() {
    return this.prisma.db;
  }

  async stations(query: DashboardQueryDto, access: DashboardAccess) {
    const now = new Date();
    const window = dashboardWindow(query, now);
    const { from, to } = rangeParams(query);

    const [stationRows, revenueByStation, incidents, incidentModels, live] = await Promise.all([
      this.db.query(
        this.db.raw.sql`
          SELECT st."id" AS "stationId",
                 st."code" AS "code",
                 st."name" AS "name",
                 st."status" AS "status",
                 st."chargingCapacity" AS "chargingCapacity",
                 COUNT(s."id") FILTER (WHERE s."completedAt" >= ${from} AND s."completedAt" < ${to})::int AS "completed",
                 COUNT(s."id") FILTER (WHERE s."completedAt" >= ${from} AND s."completedAt" < ${to}
                                         AND s."status" = 'reversed')::int AS "refunds",
                 COUNT(s."id") FILTER (WHERE s."failedAt" >= ${from} AND s."failedAt" < ${to})::int AS "failed",
                 COUNT(s."id") FILTER (WHERE s."cancelledAt" >= ${from} AND s."cancelledAt" < ${to})::int AS "cancelled",
                 COUNT(DISTINCT s."swapperId") FILTER (WHERE s."completedAt" >= ${from}
                                                         AND s."completedAt" < ${to})::int AS "swappers",
                 (percentile_cont(0.5) WITHIN GROUP (ORDER BY (EXTRACT(EPOCH FROM (s."completedAt" - s."assignedAt")) / 60.0)::float8)
                    FILTER (WHERE s."completedAt" >= ${from} AND s."completedAt" < ${to}
                              AND s."assignedAt" IS NOT NULL))::float8 AS "p50Minutes",
                 (percentile_cont(0.9) WITHIN GROUP (ORDER BY (EXTRACT(EPOCH FROM (s."completedAt" - s."assignedAt")) / 60.0)::float8)
                    FILTER (WHERE s."completedAt" >= ${from} AND s."completedAt" < ${to}
                              AND s."assignedAt" IS NOT NULL))::float8 AS "p90Minutes",
                 (AVG(s."incomingSoc") FILTER (WHERE s."completedAt" >= ${from} AND s."completedAt" < ${to}))::float8 AS "avgIncomingSoc",
                 (AVG(s."outgoingSoc") FILTER (WHERE s."completedAt" >= ${from} AND s."completedAt" < ${to}))::float8 AS "avgOutgoingSoc",
                 MIN(s."completedAt") FILTER (WHERE s."completedAt" >= ${from} AND s."completedAt" < ${to}) AS "firstCompletedAt"
            FROM "public"."Station" st
            LEFT JOIN "public"."SwapTransaction" s
                   ON s."stationId" = st."id"
                  AND ((s."completedAt" >= ${from} AND s."completedAt" < ${to})
                    OR (s."failedAt" >= ${from} AND s."failedAt" < ${to})
                    OR (s."cancelledAt" >= ${from} AND s."cancelledAt" < ${to}))
           GROUP BY st."id", st."code", st."name", st."status", st."chargingCapacity"
           ORDER BY "completed" DESC, st."name", st."id"`
          .returnsRow({
            stationId: INT,
            code: TEXT_COL,
            name: TEXT_COL,
            status: TEXT_COL,
            chargingCapacity: INT,
            completed: INT,
            refunds: INT,
            failed: INT,
            cancelled: INT,
            swappers: INT,
            p50Minutes: FLOAT_OR_NULL,
            p90Minutes: FLOAT_OR_NULL,
            avgIncomingSoc: FLOAT_OR_NULL,
            avgOutgoingSoc: FLOAT_OR_NULL,
            firstCompletedAt: TIMESTAMP_OR_NULL,
          })
          .build(),
      ),
      access.money ? this.revenueByStation(query) : Promise.resolve(null),
      this.db
        .query(
          this.db.raw.sql`
            SELECT COUNT(*) FILTER (WHERE i."createdAt" >= ${from} AND i."createdAt" < ${to})::int AS "reported",
                   COUNT(*) FILTER (WHERE i."damagedAt" >= ${from} AND i."damagedAt" < ${to})::int AS "damaged",
                   COUNT(*) FILTER (WHERE i."dismissedAt" >= ${from} AND i."dismissedAt" < ${to})::int AS "dismissed",
                   (percentile_cont(0.5) WITHIN GROUP (
                      ORDER BY (EXTRACT(EPOCH FROM (COALESCE(i."damagedAt", i."dismissedAt") - i."createdAt")) / 3600.0)::float8)
                      FILTER (WHERE COALESCE(i."damagedAt", i."dismissedAt") >= ${from}
                                AND COALESCE(i."damagedAt", i."dismissedAt") < ${to}))::float8 AS "medianHoursToDecision"
              FROM "public"."Incident" i`
            .returnsRow({ reported: INT, damaged: INT, dismissed: INT, medianHoursToDecision: FLOAT_OR_NULL })
            .build(),
        )
        .first(),
      // Exposure is the packs handed out in swaps: incidents per 1,000 hand-outs of that manufacturer and model.
      this.db.query(
        this.db.raw.sql`
          WITH "inc" AS (
            SELECT COALESCE(b."manufacturer", '') AS "manufacturer", COALESCE(b."model", '') AS "model", COUNT(*) AS "incidents"
              FROM "public"."Incident" i
              JOIN "public"."Battery" b ON b."id" = i."batteryId"
             WHERE i."createdAt" >= ${from} AND i."createdAt" < ${to}
             GROUP BY 1, 2
          ), "out" AS (
            SELECT COALESCE(b."manufacturer", '') AS "manufacturer", COALESCE(b."model", '') AS "model", COUNT(*) AS "swaps"
              FROM "public"."SwapTransaction" s
              JOIN "public"."Battery" b ON b."id" = s."newBatteryId"
             WHERE s."completedAt" >= ${from} AND s."completedAt" < ${to}
             GROUP BY 1, 2
          )
          SELECT COALESCE("inc"."manufacturer", "out"."manufacturer") AS "manufacturer",
                 COALESCE("inc"."model", "out"."model") AS "model",
                 COALESCE("inc"."incidents", 0)::int AS "incidents",
                 COALESCE("out"."swaps", 0)::int AS "swaps"
            FROM "inc"
            FULL OUTER JOIN "out" ON "out"."manufacturer" = "inc"."manufacturer" AND "out"."model" = "inc"."model"
           ORDER BY 3 DESC, 4 DESC, 1, 2`
          .returnsRow({ manufacturer: TEXT_COL, model: TEXT_COL, incidents: INT, swaps: INT })
          .build(),
      ),
      query.live === false ? Promise.resolve(null) : this.live(this.db, now),
    ]);

    const firstCompletedAt = stationRows.reduce<Date | null>(
      (first, row) => (row.firstCompletedAt && (!first || row.firstCompletedAt < first) ? row.firstCompletedAt : first),
      null,
    );
    const start = window.from ?? firstCompletedAt;
    const days = start ? daysCovered(start, window.asOf) : 1;
    const totalCompleted = stationRows.reduce((sum, row) => sum + row.completed, 0);
    const stockByStation = new Map((live?.stock ?? []).map((row) => [row.stationId, row]));
    const operatorsByStation = new Map((live?.operators ?? []).map((row) => [row.stationId, row.operators]));

    const stations = stationRows.map(({ firstCompletedAt: _first, ...row }) => {
      const stock = stockByStation.get(row.stationId);
      return {
        ...row,
        perDay: round(row.completed / days, 1),
        share: round(ratio(row.completed, totalCompleted), 4),
        completionRate: round(ratio(row.completed, row.completed + row.failed + row.cancelled), 4),
        swapsPerSwapperPerDay: round(ratio(row.completed, row.swappers * days), 1),
        p50Minutes: round(row.p50Minutes, 1),
        p90Minutes: round(row.p90Minutes, 1),
        avgIncomingSoc: round(row.avgIncomingSoc, 1),
        avgOutgoingSoc: round(row.avgOutgoingSoc, 1),
        netRevenue: revenueByStation ? (revenueByStation.get(row.stationId) ?? 0) : null,
        stock: stock
          ? {
              packs: stock.packs,
              ready: stock.ready,
              charging: stock.charging,
              staleCharging: stock.staleCharging,
              outOfService: stock.outOfService,
              operators: operatorsByStation.get(row.stationId) ?? 0,
            }
          : null,
      };
    });

    return {
      range: rangeEcho(query),
      timeZone: window.timeZone,
      generatedAt: now.toISOString(),
      days,
      currency: DEFAULT_CURRENCY,
      totals: {
        completed: totalCompleted,
        stations: stationRows.length,
        activeStations: stationRows.filter((row) => row.status === 'active').length,
        perStationPerDay: round(ratio(totalCompleted, stationRows.filter((row) => row.status === 'active').length * days), 1),
      },
      stations,
      incidents: {
        reported: incidents?.reported ?? 0,
        per1000Swaps: round(ratio((incidents?.reported ?? 0) * 1000, totalCompleted), 2),
        damaged: incidents?.damaged ?? 0,
        dismissed: incidents?.dismissed ?? 0,
        medianHoursToDecision: round(incidents?.medianHoursToDecision, 1),
        byModel: incidentModels.map((row) => ({
          ...row,
          per1000Swaps: round(ratio(row.incidents * 1000, row.swaps), 2),
        })),
      },
      fleet: live
        ? {
            ...live.fleet,
            /** Completed swaps per pack in circulation per day: how hard the pool works. */
            turnsPerDay: round(ratio(totalCompleted, live.fleet.inCirculation * days), 2),
          }
        : null,
      thresholds: DASHBOARD_THRESHOLDS,
    };
  }

  /** Net swap revenue per station, from the same ledger lines as the Revenue page (fees − refunds). */
  private async revenueByStation(query: DashboardQueryDto): Promise<Map<number, number>> {
    const revenue = await this.db.orm.public.RevenueAccount.where({ code: DEFAULT_REVENUE_ACCOUNT_CODE }).first();
    const { from, to } = rangeParams(query);
    const rows = await this.db.query(
      this.db.raw.sql`
        SELECT s."stationId" AS "stationId",
               COALESCE(SUM(l."amount") FILTER (WHERE t."kind" = 'swap_fee'), 0)
             - COALESCE(SUM(l."amount") FILTER (WHERE t."kind" = 'swap_refund'), 0) AS "netRevenue"
          FROM "public"."LedgerTransaction" t
          JOIN "public"."LedgerLine" l
            ON l."transactionId" = t."id" AND l."revenueAccountId" = ${intParam(revenue?.id ?? -1)}
          JOIN "public"."SwapTransaction" s ON s."id" = t."swapTransactionId"
         WHERE t."kind" IN ('swap_fee', 'swap_refund')
           AND t."createdAt" >= ${from}
           AND t."createdAt" < ${to}
         GROUP BY 1`
        .returnsRow({ stationId: INT, netRevenue: NUMERIC })
        .build(),
    );
    return new Map(rows.map((row) => [row.stationId, fromCents(toCents(row.netRevenue))]));
  }

  /** State now: shelf stock and operators per station, and the pack fleet by status, place and wear. */
  private async live(db: Db, now: Date) {
    const t = DASHBOARD_THRESHOLDS;
    const outOfService = csvParam(BATTERY_STATUS_NON_ASSIGNABLE);
    const [stock, operators, placeRows, activeBikes, wear, watchlist] = await Promise.all([
      stationStock(db, now),
      db.query(
        db.raw.sql`
          SELECT u."stationId" AS "stationId", COUNT(*)::int AS "operators"
            FROM "public"."User" u
           WHERE u."type" = 'swapper' AND u."isActive" AND u."erasedAt" IS NULL AND u."stationId" IS NOT NULL
           GROUP BY 1`
          .returnsRow({ stationId: INT, operators: INT })
          .build(),
      ),
      db.query(
        db.raw.sql`
          SELECT b."status"::text AS "status",
                 CASE WHEN b."stationId" IS NOT NULL THEN 'station'
                      WHEN bk."id" IS NOT NULL THEN 'bike'
                      WHEN ii."id" IS NOT NULL THEN 'warehouse'
                      ELSE 'unplaced' END AS "location",
                 COUNT(*)::int AS "packs",
                 COUNT(*) FILTER (WHERE b."status"::text <> ALL(string_to_array(${outOfService}, ',')))::int AS "inService"
            FROM "public"."Battery" b
            LEFT JOIN "public"."Bike" bk ON bk."currentBatteryId" = b."id"
            LEFT JOIN "public"."InventoryItem" ii ON ii."batteryId" = b."id"
           GROUP BY 1, 2
           ORDER BY 2, 1`
          .returnsRow({ status: TEXT_COL, location: TEXT_COL, packs: INT, inService: INT })
          .build(),
      ),
      db
        .query(
          db.raw.sql`SELECT COUNT(*)::int AS "count" FROM "public"."Bike" b WHERE b."status" = 'active'`
            .returnsRow({ count: INT })
            .build(),
        )
        .first(),
      // Retired packs are out of the fleet for good, so they are left out of wear.
      db
        .query(
          db.raw.sql`
            SELECT COUNT(*) FILTER (WHERE b."soh" >= 90)::int AS "soh90",
                   COUNT(*) FILTER (WHERE b."soh" >= 80 AND b."soh" < 90)::int AS "soh80",
                   COUNT(*) FILTER (WHERE b."soh" >= 70 AND b."soh" < 80)::int AS "soh70",
                   COUNT(*) FILTER (WHERE b."soh" < 70)::int AS "sohUnder70",
                   COUNT(*) FILTER (WHERE b."cycleCount" < 100)::int AS "c0",
                   COUNT(*) FILTER (WHERE b."cycleCount" >= 100 AND b."cycleCount" < 250)::int AS "c100",
                   COUNT(*) FILTER (WHERE b."cycleCount" >= 250 AND b."cycleCount" < 500)::int AS "c250",
                   COUNT(*) FILTER (WHERE b."cycleCount" >= 500 AND b."cycleCount" < 1000)::int AS "c500",
                   COUNT(*) FILTER (WHERE b."cycleCount" >= 1000)::int AS "c1000",
                   (AVG(b."soh"))::float8 AS "avgSoh",
                   (percentile_cont(0.5) WITHIN GROUP (ORDER BY b."cycleCount"::float8))::float8 AS "cyclesP50",
                   (percentile_cont(0.9) WITHIN GROUP (ORDER BY b."cycleCount"::float8))::float8 AS "cyclesP90",
                   MAX(b."cycleCount") AS "cyclesMax"
              FROM "public"."Battery" b
             WHERE b."status" <> 'retired'`
            .returnsRow({
              soh90: INT,
              soh80: INT,
              soh70: INT,
              sohUnder70: INT,
              c0: INT,
              c100: INT,
              c250: INT,
              c500: INT,
              c1000: INT,
              avgSoh: FLOAT_OR_NULL,
              cyclesP50: FLOAT_OR_NULL,
              cyclesP90: FLOAT_OR_NULL,
              cyclesMax: INT_OR_NULL,
            })
            .build(),
        )
        .first(),
      db.query(
        db.raw.sql`
          SELECT b."id" AS "batteryId",
                 b."serialNumber" AS "serialNumber",
                 b."manufacturer" AS "manufacturer",
                 b."model" AS "model",
                 b."soh" AS "soh",
                 b."cycleCount" AS "cycleCount",
                 b."status"::text AS "status",
                 CASE WHEN b."stationId" IS NOT NULL THEN 'station'
                      WHEN bk."id" IS NOT NULL THEN 'bike'
                      WHEN ii."id" IS NOT NULL THEN 'warehouse'
                      ELSE 'unplaced' END AS "location",
                 st."name" AS "stationName",
                 bk."plateNumber" AS "bikePlate",
                 COUNT(*) OVER ()::int AS "total"
            FROM "public"."Battery" b
            LEFT JOIN "public"."Station" st ON st."id" = b."stationId"
            LEFT JOIN "public"."Bike" bk ON bk."currentBatteryId" = b."id"
            LEFT JOIN "public"."InventoryItem" ii ON ii."batteryId" = b."id"
           WHERE b."status" <> 'retired' AND b."soh" < ${intParam(t.replacementSoh)}
           ORDER BY b."soh", b."cycleCount" DESC, b."id"
           LIMIT ${intParam(t.listLimit)}`
          .returnsRow({
            batteryId: INT,
            serialNumber: TEXT_COL,
            manufacturer: TEXT_OR_NULL,
            model: TEXT_OR_NULL,
            soh: INT,
            cycleCount: INT,
            status: TEXT_COL,
            location: TEXT_COL,
            stationName: TEXT_OR_NULL,
            bikePlate: TEXT_OR_NULL,
            total: INT,
          })
          .build(),
      ),
    ]);

    // In circulation: in service on a station shelf or a bike (not in a warehouse).
    const inCirculation = placeRows
      .filter((row) => row.location === 'station' || row.location === 'bike')
      .reduce((sum, row) => sum + row.inService, 0);
    const bikes = activeBikes?.count ?? 0;

    return {
      stock,
      operators,
      fleet: {
        packs: placeRows.reduce((sum, row) => sum + row.packs, 0),
        byStatusAndLocation: placeRows.map(({ inService: _inService, ...row }) => row),
        inCirculation,
        activeBikes: bikes,
        packsPerActiveBike: round(ratio(inCirculation, bikes), 2),
        soh: {
          average: round(wear?.avgSoh, 1),
          buckets: [
            { bucket: SOH_BUCKETS[0], packs: wear?.soh90 ?? 0 },
            { bucket: SOH_BUCKETS[1], packs: wear?.soh80 ?? 0 },
            { bucket: SOH_BUCKETS[2], packs: wear?.soh70 ?? 0 },
            { bucket: SOH_BUCKETS[3], packs: wear?.sohUnder70 ?? 0 },
          ],
        },
        cycles: {
          p50: round(wear?.cyclesP50, 0),
          p90: round(wear?.cyclesP90, 0),
          max: wear?.cyclesMax ?? null,
          buckets: [
            { bucket: CYCLE_BUCKETS[0], packs: wear?.c0 ?? 0 },
            { bucket: CYCLE_BUCKETS[1], packs: wear?.c100 ?? 0 },
            { bucket: CYCLE_BUCKETS[2], packs: wear?.c250 ?? 0 },
            { bucket: CYCLE_BUCKETS[3], packs: wear?.c500 ?? 0 },
            { bucket: CYCLE_BUCKETS[4], packs: wear?.c1000 ?? 0 },
          ],
        },
        replacementWatchlist: {
          count: watchlist[0]?.total ?? 0,
          packs: watchlist.map(({ total: _total, ...row }) => row),
        },
      },
    };
  }
}
