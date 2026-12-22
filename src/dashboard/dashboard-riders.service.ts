import { Injectable } from '@nestjs/common';
import { DEFAULT_CURRENCY } from '../config/default-currency.js';
import { getSwapFullBatteryFee, getSwapMaxIncomingSoc } from '../config/swap-fee.config.js';
import { fromCents, toCents } from '../ledger/money.js';
import { PrismaService } from '../prisma.service.js';
import { rangeEcho, rangeParams } from '../reconciliation/range-params.js';
import type { DashboardQueryDto } from './dashboard-query.dto.js';
import {
  FLOAT_OR_NULL,
  INT,
  NUMERIC,
  TEXT_COL,
  TEXT_OR_NULL,
  TIMESTAMP_OR_NULL,
  atParam,
  fullName,
  intParam,
  type Db,
} from './dashboard-sql.js';
import { DASHBOARD_THRESHOLDS } from './dashboard-thresholds.js';
import { dashboardWindow, daysAfter, daysBefore, daysCovered, ratio, round } from './dashboard-window.js';
import { swapOutcomes } from './swap-outcomes.js';

/** Average swaps per day over the period, per active rider. */
export const FREQUENCY_BUCKETS = ['under1', '1to2', '2to3', '3plus'] as const;

export const RIDER_SEGMENTS = ['independent', 'fleet', 'owner_rider'] as const;

/**
 * Smallest payer-wallet balance that can pass the assign check for any allowed incoming SOC: assign
 * needs the worst case, a full pack out, so `(100 − maxIncomingSoc)%` of the full-pack fee. Null
 * when the fee is not configured.
 */
export function minimumSwapBalance(): number | null {
  try {
    const fee = getSwapFullBatteryFee();
    const maxIncoming = getSwapMaxIncomingSoc();
    return Math.round(((100 - maxIncoming) / 100) * fee * 100) / 100;
  } catch {
    return null;
  }
}

/** Riders tab: demand. Who rides, how often, who stopped, and who cannot swap next time. */
@Injectable()
export class DashboardRidersService {
  constructor(private readonly prisma: PrismaService) {}

  private get db() {
    return this.prisma.db;
  }

  async riders(query: DashboardQueryDto) {
    const now = new Date();
    const window = dashboardWindow(query, now);
    const { from, to } = rangeParams(query);
    const asOf = atParam(window.asOf);

    const outcomes = await swapOutcomes(this.db, query);
    const start = window.from ?? outcomes.firstCompletedAt;
    const days = start ? daysCovered(start, window.asOf) : 1;

    const [rolling, acquisition, frequencyRows, segmentRows, topUps, live] = await Promise.all([
      this.db
        .query(
          this.db.raw.sql`
            SELECT COUNT(DISTINCT s."userId") FILTER (WHERE s."completedAt" >= ${atParam(daysBefore(window.asOf, 1))})::int AS "day",
                   COUNT(DISTINCT s."userId") FILTER (WHERE s."completedAt" >= ${atParam(daysBefore(window.asOf, 7))})::int AS "week",
                   COUNT(DISTINCT s."userId")::int AS "month"
              FROM "public"."SwapTransaction" s
             WHERE s."completedAt" >= ${atParam(daysBefore(window.asOf, 30))}
               AND s."completedAt" < ${asOf}`
            .returnsRow({ day: INT, week: INT, month: INT })
            .build(),
        )
        .first(),
      this.db
        .query(
          this.db.raw.sql`
            WITH "first" AS (
              SELECT s."userId", MIN(s."completedAt") AS "at"
                FROM "public"."SwapTransaction" s
               WHERE s."completedAt" IS NOT NULL
               GROUP BY s."userId"
            )
            SELECT (SELECT COUNT(*)
                      FROM "public"."User" u
                     WHERE u."type" = 'rider' AND u."createdAt" >= ${from} AND u."createdAt" < ${to})::int AS "registered",
                   (SELECT COUNT(*)
                      FROM "public"."User" u
                      JOIN "first" f ON f."userId" = u."id"
                     WHERE u."type" = 'rider' AND u."createdAt" >= ${from} AND u."createdAt" < ${to})::int AS "registeredActivated",
                   (SELECT COUNT(*) FROM "first" f WHERE f."at" >= ${from} AND f."at" < ${to})::int AS "firstSwaps",
                   (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY (GREATEST(EXTRACT(EPOCH FROM (f."at" - u."createdAt")), 0) / 86400.0)::float8)
                      FROM "first" f
                      JOIN "public"."User" u ON u."id" = f."userId"
                     WHERE f."at" >= ${from} AND f."at" < ${to})::float8 AS "medianDaysToFirstSwap"`
            .returnsRow({
              registered: INT,
              registeredActivated: INT,
              firstSwaps: INT,
              medianDaysToFirstSwap: FLOAT_OR_NULL,
            })
            .build(),
        )
        .first(),
      this.db.query(
        this.db.raw.sql`
          SELECT CASE WHEN c."swaps" < ${intParam(days)} THEN 0
                      WHEN c."swaps" < 2 * ${intParam(days)} THEN 1
                      WHEN c."swaps" < 3 * ${intParam(days)} THEN 2
                      ELSE 3 END AS "bucket",
                 COUNT(*)::int AS "riders"
            FROM (SELECT s."userId", COUNT(*) AS "swaps"
                    FROM "public"."SwapTransaction" s
                   WHERE s."completedAt" >= ${from} AND s."completedAt" < ${to}
                   GROUP BY s."userId") c
           GROUP BY 1`
          .returnsRow({ bucket: INT, riders: INT })
          .build(),
      ),
      this.db.query(
        this.db.raw.sql`
          SELECT CASE WHEN u."type" = 'owner' THEN 'owner_rider'
                      WHEN u."ownerId" IS NOT NULL THEN 'fleet'
                      ELSE 'independent' END AS "segment",
                 COUNT(DISTINCT s."userId")::int AS "riders",
                 COUNT(*)::int AS "swaps"
            FROM "public"."SwapTransaction" s
            JOIN "public"."User" u ON u."id" = s."userId"
           WHERE s."completedAt" >= ${from} AND s."completedAt" < ${to}
           GROUP BY 1`
          .returnsRow({ segment: TEXT_COL, riders: INT, swaps: INT })
          .build(),
      ),
      this.db
        .query(
          this.db.raw.sql`
            SELECT COUNT(*)::int AS "count",
                   COALESCE(SUM(r."walletCredit"), 0) AS "walletCredit",
                   COUNT(DISTINCT COALESCE('u' || r."riderUserId"::text, 'o' || r."ownerId"::text))::int AS "customers"
              FROM "public"."AgentTopUpReceipt" r
             WHERE r."createdAt" >= ${from} AND r."createdAt" < ${to}`
            .returnsRow({ count: INT, walletCredit: NUMERIC, customers: INT })
            .build(),
        )
        .first(),
      query.live === false ? Promise.resolve(null) : this.live(this.db, now),
    ]);

    const frequency = new Map(frequencyRows.map((row) => [row.bucket, row.riders]));
    const segments = new Map(segmentRows.map((row) => [row.segment, row]));
    const topUpCount = topUps?.count ?? 0;
    const topUpCredit = toCents(topUps?.walletCredit ?? 0);

    return {
      range: rangeEcho(query),
      timeZone: window.timeZone,
      generatedAt: now.toISOString(),
      days,
      currency: DEFAULT_CURRENCY,
      active: {
        inPeriod: outcomes.activeRiders,
        /** Rolling windows ending where the period stops (now, for a period still running). */
        day: rolling?.day ?? 0,
        week: rolling?.week ?? 0,
        month: rolling?.month ?? 0,
        /** Daily ÷ 30-day active riders: the share of the month's riders who ride on a given day. */
        stickiness: round(ratio(rolling?.day ?? 0, rolling?.month ?? 0), 4),
        swapsPerRiderPerDay: round(ratio(outcomes.completed, outcomes.activeRiders * days)),
      },
      acquisition: {
        /** Rider accounts created in the period. */
        registered: acquisition?.registered ?? 0,
        /** Of those, how many have completed a swap since. */
        registeredActivated: acquisition?.registeredActivated ?? 0,
        activationRate: round(ratio(acquisition?.registeredActivated ?? 0, acquisition?.registered ?? 0), 4),
        /** Riders (any sign-up date) whose first swap ever was in the period. */
        firstSwaps: acquisition?.firstSwaps ?? 0,
        medianDaysToFirstSwap: round(acquisition?.medianDaysToFirstSwap, 1),
      },
      frequency: FREQUENCY_BUCKETS.map((bucket, index) => ({ bucket, riders: frequency.get(index) ?? 0 })),
      segments: RIDER_SEGMENTS.map((segment) => ({
        segment,
        riders: segments.get(segment)?.riders ?? 0,
        swaps: segments.get(segment)?.swaps ?? 0,
      })),
      topUps: {
        count: topUpCount,
        walletCredit: fromCents(topUpCredit),
        average: topUpCount > 0 ? fromCents(Math.round(topUpCredit / topUpCount)) : null,
        customers: topUps?.customers ?? 0,
        perActiveRider: round(ratio(topUpCount, outcomes.activeRiders)),
      },
      live,
      thresholds: DASHBOARD_THRESHOLDS,
    };
  }

  /** State now: lapsed riders, wallet cover, bikes and cards. Lists leave out erased users. */
  private async live(db: Db, now: Date) {
    const t = DASHBOARD_THRESHOLDS;
    const limit = intParam(t.listLimit);
    const minimum = minimumSwapBalance();

    // Lists are capped at `listLimit`, most recent first: the riders and bikes that just went quiet or will
    // be turned away next are the ones a call can still help; `total` counts them all.
    const [lapsedRows, prepaid, lowBalanceRows, bikeRows, idleRows, noCardRows, expiring] = await Promise.all([
      db.query(
        db.raw.sql`
          SELECT u."id" AS "userId",
                 u."firstName" AS "firstName",
                 u."lastName" AS "lastName",
                 u."phone" AS "phone",
                 MAX(s."completedAt") AS "lastSwapAt",
                 COUNT(*)::int AS "swaps",
                 COUNT(*) OVER ()::int AS "total"
            FROM "public"."SwapTransaction" s
            JOIN "public"."User" u ON u."id" = s."userId"
           WHERE s."completedAt" >= ${atParam(daysBefore(now, t.lapsedLookbackDays))}
             AND u."erasedAt" IS NULL
           GROUP BY u."id", u."firstName", u."lastName", u."phone"
          HAVING MAX(s."completedAt") < ${atParam(daysBefore(now, t.lapsedQuietDays))}
           ORDER BY "lastSwapAt" DESC, u."id"
           LIMIT ${limit}`
          .returnsRow({
            userId: INT,
            firstName: TEXT_COL,
            lastName: TEXT_COL,
            phone: TEXT_OR_NULL,
            lastSwapAt: TIMESTAMP_OR_NULL,
            swaps: INT,
            total: INT,
          })
          .build(),
      ),
      db
        .query(
          db.raw.sql`
            SELECT COALESCE(SUM(w."balance") FILTER (WHERE w."userId" IS NOT NULL), 0) AS "riders",
                   COALESCE(SUM(w."balance") FILTER (WHERE w."ownerId" IS NOT NULL), 0) AS "owners"
              FROM "public"."Wallet" w
             WHERE w."agentId" IS NULL`
            .returnsRow({ riders: NUMERIC, owners: NUMERIC })
            .build(),
        )
        .first(),
      // The wallet each rider's swaps are paid from: an owner-operator's fleet wallet, else their own.
      minimum == null
        ? Promise.resolve(null)
        : db.query(
            db.raw.sql`
              SELECT r."userId" AS "userId",
                     u."firstName" AS "firstName",
                     u."lastName" AS "lastName",
                     u."phone" AS "phone",
                     r."lastSwapAt" AS "lastSwapAt",
                     CASE WHEN u."type" = 'owner' THEN ow."balance" ELSE uw."balance" END AS "balance",
                     COUNT(*) OVER ()::int AS "total"
                FROM (SELECT s."userId", MAX(s."completedAt") AS "lastSwapAt"
                        FROM "public"."SwapTransaction" s
                       WHERE s."completedAt" >= ${atParam(daysBefore(now, t.activeRiderDays))}
                       GROUP BY s."userId") r
                JOIN "public"."User" u ON u."id" = r."userId"
                LEFT JOIN "public"."Wallet" uw ON uw."userId" = u."id"
                LEFT JOIN "public"."Owner" o ON o."userId" = u."id"
                LEFT JOIN "public"."Wallet" ow ON ow."ownerId" = o."id"
               WHERE u."erasedAt" IS NULL
                 AND COALESCE(CASE WHEN u."type" = 'owner' THEN ow."balance" ELSE uw."balance" END, 0) * 100
                     < ${intParam(Math.round(minimum * 100))}
               ORDER BY r."lastSwapAt" DESC, r."userId"
               LIMIT ${limit}`
              .returnsRow({
                userId: INT,
                firstName: TEXT_COL,
                lastName: TEXT_COL,
                phone: TEXT_OR_NULL,
                lastSwapAt: TIMESTAMP_OR_NULL,
                balance: { codecId: 'pg/numeric@1', nullable: true },
                total: INT,
              })
              .build(),
          ),
      db.query(
        db.raw.sql`
          SELECT b."status"::text AS "status",
                 COUNT(*)::int AS "bikes",
                 COUNT(ii."id")::int AS "inStock"
            FROM "public"."Bike" b
            LEFT JOIN "public"."InventoryItem" ii ON ii."bikeId" = b."id"
           GROUP BY 1`
          .returnsRow({ status: TEXT_COL, bikes: INT, inStock: INT })
          .build(),
      ),
      db.query(
        db.raw.sql`
          SELECT b."id" AS "bikeId",
                 b."plateNumber" AS "plateNumber",
                 b."model" AS "model",
                 u."id" AS "riderUserId",
                 u."firstName" AS "firstName",
                 u."lastName" AS "lastName",
                 u."phone" AS "phone",
                 (SELECT MAX(s."completedAt") FROM "public"."SwapTransaction" s WHERE s."bikeId" = b."id") AS "lastSwapAt",
                 COUNT(*) OVER ()::int AS "total"
            FROM "public"."Bike" b
            JOIN "public"."User" u ON u."id" = b."userId"
           WHERE b."status" = 'active'
             AND u."erasedAt" IS NULL
             AND NOT EXISTS (SELECT 1
                               FROM "public"."SwapTransaction" s
                              WHERE s."bikeId" = b."id"
                                AND s."completedAt" >= ${atParam(daysBefore(now, t.idleBikeDays))})
           ORDER BY "lastSwapAt" DESC NULLS LAST, b."id"
           LIMIT ${limit}`
          .returnsRow({
            bikeId: INT,
            plateNumber: TEXT_OR_NULL,
            model: TEXT_COL,
            riderUserId: INT,
            firstName: TEXT_COL,
            lastName: TEXT_COL,
            phone: TEXT_OR_NULL,
            lastSwapAt: TIMESTAMP_OR_NULL,
            total: INT,
          })
          .build(),
      ),
      // A rider on a bike with no card that can start a swap (active and not expired). Newest riders first:
      // most are waiting for their first card.
      db.query(
        db.raw.sql`
          SELECT u."id" AS "userId",
                 u."firstName" AS "firstName",
                 u."lastName" AS "lastName",
                 u."phone" AS "phone",
                 b."id" AS "bikeId",
                 b."plateNumber" AS "plateNumber",
                 COUNT(*) OVER ()::int AS "total"
            FROM "public"."Bike" b
            JOIN "public"."User" u ON u."id" = b."userId"
           WHERE u."erasedAt" IS NULL
             AND NOT EXISTS (SELECT 1
                               FROM "public"."NfcCard" c
                              WHERE c."userId" = u."id"
                                AND c."status" = 'active'
                                AND (c."expiresAt" IS NULL OR c."expiresAt" > ${atParam(now)}))
           ORDER BY u."id" DESC
           LIMIT ${limit}`
          .returnsRow({
            userId: INT,
            firstName: TEXT_COL,
            lastName: TEXT_COL,
            phone: TEXT_OR_NULL,
            bikeId: INT,
            plateNumber: TEXT_OR_NULL,
            total: INT,
          })
          .build(),
      ),
      db
        .query(
          db.raw.sql`
            SELECT COUNT(*)::int AS "count"
              FROM "public"."NfcCard" c
             WHERE c."status" = 'active'
               AND c."expiresAt" > ${atParam(now)}
               AND c."expiresAt" <= ${atParam(daysAfter(now, t.cardExpiryDays))}`
            .returnsRow({ count: INT })
            .build(),
        )
        .first(),
    ]);

    const bikes = new Map(bikeRows.map((row) => [row.status, row]));
    const person = (row: { firstName: string; lastName: string }) => fullName(row.firstName, row.lastName);

    return {
      lapsed: {
        count: lapsedRows[0]?.total ?? 0,
        riders: lapsedRows.map(({ total: _total, firstName, lastName, ...row }) => ({
          ...row,
          name: person({ firstName, lastName }),
        })),
      },
      wallets: {
        /** Prepaid balance riders and fleets hold now (agent float excluded). */
        prepaid: fromCents(toCents(prepaid?.riders ?? 0) + toCents(prepaid?.owners ?? 0)),
        riderWallets: fromCents(toCents(prepaid?.riders ?? 0)),
        fleetWallets: fromCents(toCents(prepaid?.owners ?? 0)),
        /** Below this, assign rejects a rider whatever SOC their pack comes in at. Null: swap fee not configured. */
        minimumBalance: minimum,
        belowMinimum:
          lowBalanceRows == null
            ? null
            : {
                count: lowBalanceRows[0]?.total ?? 0,
                riders: lowBalanceRows.map(({ total: _total, firstName, lastName, balance, ...row }) => ({
                  ...row,
                  name: person({ firstName, lastName }),
                  balance: balance == null ? null : fromCents(toCents(balance)),
                })),
              },
      },
      bikes: {
        active: bikes.get('active')?.bikes ?? 0,
        reserved: bikes.get('reserved')?.bikes ?? 0,
        available: bikes.get('available')?.bikes ?? 0,
        inStock: bikeRows.reduce((sum, row) => sum + row.inStock, 0),
        idle: {
          count: idleRows[0]?.total ?? 0,
          bikes: idleRows.map(({ total: _total, firstName, lastName, ...row }) => ({
            ...row,
            riderName: person({ firstName, lastName }),
          })),
        },
      },
      cards: {
        ridersWithoutUsableCard: {
          count: noCardRows[0]?.total ?? 0,
          riders: noCardRows.map(({ total: _total, firstName, lastName, ...row }) => ({
            ...row,
            name: person({ firstName, lastName }),
          })),
        },
        expiringSoon: expiring?.count ?? 0,
      },
    };
  }
}
