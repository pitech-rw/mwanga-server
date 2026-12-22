import { Injectable } from '@nestjs/common';
import { DEFAULT_CURRENCY } from '../config/default-currency.js';
import { fromCents, toCents } from '../ledger/money.js';
import { PrismaService } from '../prisma.service.js';
import { rangeEcho, rangeParams } from '../reconciliation/range-params.js';
import { saleArrears } from '../sales/sale-schedule.js';
import type { DashboardQueryDto } from './dashboard-query.dto.js';
import {
  FLOAT_OR_NULL,
  INT,
  NUMERIC,
  TEXT_COL,
  TEXT_OR_NULL,
  TIMESTAMP,
  TIMESTAMP_OR_NULL,
  atParam,
  type Db,
} from './dashboard-sql.js';
import { DASHBOARD_THRESHOLDS } from './dashboard-thresholds.js';
import { dashboardWindow, daysBefore, daysCovered, ratio, round, wholeDaysBetween } from './dashboard-window.js';
import { saleCollections } from './sale-collections.js';
import { salesPortfolio } from './sales-portfolio.js';

/**
 * Sales & financing tab: bikes sold, cash collected against them, and the credit risk of bikes
 * handed over on instalments.
 */
@Injectable()
export class DashboardSalesService {
  constructor(private readonly prisma: PrismaService) {}

  private get db() {
    return this.prisma.db;
  }

  async sales(query: DashboardQueryDto) {
    const now = new Date();
    const window = dashboardWindow(query, now);
    const { from, to } = rangeParams(query);

    const [booked, milestones, collections, live] = await Promise.all([
      this.db
        .query(
          this.db.raw.sql`
            SELECT COUNT(*)::int AS "count",
                   COALESCE(SUM(s."totalPrice"), 0) AS "value",
                   COALESCE(SUM(s."listPrice"), 0) AS "listValue",
                   COALESCE(SUM(s."discountAmount"), 0) AS "discount",
                   COUNT(*) FILTER (WHERE s."paymentPlan" = 'full')::int AS "full",
                   COUNT(*) FILTER (WHERE s."paymentPlan" = 'instalment')::int AS "instalment",
                   COUNT(*) FILTER (WHERE s."instalmentFrequency" = 'daily')::int AS "daily",
                   COUNT(*) FILTER (WHERE s."instalmentFrequency" = 'weekly')::int AS "weekly",
                   COUNT(*) FILTER (WHERE s."instalmentFrequency" = 'monthly')::int AS "monthly",
                   MIN(s."createdAt") AS "firstAt"
              FROM "public"."Sale" s
             WHERE s."createdAt" >= ${from} AND s."createdAt" < ${to}`
            .returnsRow({
              count: INT,
              value: NUMERIC,
              listValue: NUMERIC,
              discount: NUMERIC,
              full: INT,
              instalment: INT,
              daily: INT,
              weekly: INT,
              monthly: INT,
              firstAt: TIMESTAMP_OR_NULL,
            })
            .build(),
        )
        .first(),
      this.db
        .query(
          this.db.raw.sql`
            SELECT COUNT(*) FILTER (WHERE s."handedOverAt" >= ${from} AND s."handedOverAt" < ${to})::int AS "handedOver",
                   (percentile_cont(0.5) WITHIN GROUP (
                      ORDER BY (EXTRACT(EPOCH FROM (s."handedOverAt" - s."createdAt")) / 86400.0)::float8)
                      FILTER (WHERE s."handedOverAt" >= ${from} AND s."handedOverAt" < ${to}))::float8 AS "medianDaysToHandover",
                   COUNT(*) FILTER (WHERE s."paidOffAt" >= ${from} AND s."paidOffAt" < ${to})::int AS "paidOff",
                   COUNT(*) FILTER (WHERE s."cancelledAt" >= ${from} AND s."cancelledAt" < ${to})::int AS "cancelled"
              FROM "public"."Sale" s`
            .returnsRow({ handedOver: INT, medianDaysToHandover: FLOAT_OR_NULL, paidOff: INT, cancelled: INT })
            .build(),
        )
        .first(),
      saleCollections(this.db, query),
      query.live === false ? Promise.resolve(null) : this.live(this.db, now),
    ]);

    const start = window.from ?? booked?.firstAt ?? null;
    const days = start ? daysCovered(start, window.asOf) : 1;
    const listValue = toCents(booked?.listValue ?? 0);
    const discount = toCents(booked?.discount ?? 0);

    return {
      range: rangeEcho(query),
      timeZone: window.timeZone,
      generatedAt: now.toISOString(),
      days,
      currency: DEFAULT_CURRENCY,
      booked: {
        /** Sales recorded in the period, whatever became of them. */
        count: booked?.count ?? 0,
        value: fromCents(toCents(booked?.value ?? 0)),
        listValue: fromCents(listValue),
        discount: fromCents(discount),
        discountRate: round(ratio(discount, listValue), 4),
        plans: { full: booked?.full ?? 0, instalment: booked?.instalment ?? 0 },
        frequencies: { daily: booked?.daily ?? 0, weekly: booked?.weekly ?? 0, monthly: booked?.monthly ?? 0 },
      },
      handedOver: milestones?.handedOver ?? 0,
      medianDaysToHandover: round(milestones?.medianDaysToHandover, 1),
      paidOff: milestones?.paidOff ?? 0,
      cancelled: milestones?.cancelled ?? 0,
      collections,
      live,
      thresholds: DASHBOARD_THRESHOLDS,
    };
  }

  /** Pipeline and portfolio now, bikes sold on credit that are not being ridden, and stock. */
  private async live(db: Db, now: Date) {
    const t = DASHBOARD_THRESHOLDS;
    const idleSince = daysBefore(now, t.idleBikeDays);
    const [pipeline, delivered, quietRows, stock] = await Promise.all([
      db
        .query(
          db.raw.sql`
            SELECT COUNT(*) FILTER (WHERE s."status" = 'reserved')::int AS "reserved",
                   COUNT(*) FILTER (WHERE s."status" = 'delivered')::int AS "delivered",
                   COUNT(*) FILTER (WHERE s."status" = 'paid_off')::int AS "paidOff",
                   (percentile_cont(0.5) WITHIN GROUP (ORDER BY (EXTRACT(EPOCH FROM (${atParam(now)} - s."createdAt")) / 86400.0)::float8)
                      FILTER (WHERE s."status" = 'reserved'))::float8 AS "reservedMedianAgeDays",
                   MIN(s."createdAt") FILTER (WHERE s."status" = 'reserved') AS "oldestReservedAt"
              FROM "public"."Sale" s`
            .returnsRow({
              reserved: INT,
              delivered: INT,
              paidOff: INT,
              reservedMedianAgeDays: FLOAT_OR_NULL,
              oldestReservedAt: TIMESTAMP_OR_NULL,
            })
            .build(),
        )
        .first(),
      db.orm.public.Sale.where({ status: 'delivered' }).all(),
      // A bike that is not ridden earns its buyer nothing to repay with: the earliest sign of arrears.
      db.query(
        db.raw.sql`
          SELECT sa."id" AS "saleId",
                 sa."saleNumber" AS "saleNumber",
                 sa."bikeId" AS "bikeId",
                 b."plateNumber" AS "plateNumber",
                 o."id" AS "ownerId",
                 o."name" AS "ownerName",
                 o."phone" AS "ownerPhone",
                 sa."handedOverAt" AS "handedOverAt",
                 (SELECT MAX(s."completedAt") FROM "public"."SwapTransaction" s WHERE s."bikeId" = sa."bikeId") AS "lastSwapAt"
            FROM "public"."Sale" sa
            JOIN "public"."Bike" b ON b."id" = sa."bikeId"
            JOIN "public"."Owner" o ON o."id" = sa."ownerId"
           WHERE sa."status" = 'delivered'
             AND sa."handedOverAt" < ${atParam(idleSince)}
             AND NOT EXISTS (SELECT 1
                               FROM "public"."SwapTransaction" s
                              WHERE s."bikeId" = sa."bikeId"
                                AND s."completedAt" >= ${atParam(idleSince)})
           ORDER BY "lastSwapAt" ASC NULLS FIRST, sa."id"`
          .returnsRow({
            saleId: INT,
            saleNumber: TEXT_COL,
            bikeId: INT,
            plateNumber: TEXT_OR_NULL,
            ownerId: INT,
            ownerName: TEXT_COL,
            ownerPhone: TEXT_OR_NULL,
            handedOverAt: TIMESTAMP,
            lastSwapAt: TIMESTAMP_OR_NULL,
          })
          .build(),
      ),
      db
        .query(
          db.raw.sql`
            SELECT (SELECT COUNT(*) FROM "public"."InventoryItem" ii WHERE ii."kind" = 'bike')::int AS "inStock",
                   (SELECT COUNT(*) FROM "public"."Sale" s WHERE s."status" = 'reserved')::int AS "heldBySales"`
            .returnsRow({ inStock: INT, heldBySales: INT })
            .build(),
        )
        .first(),
    ]);

    const salesById = new Map(delivered.map((sale) => [sale.id, sale]));
    // Buyers already behind on payments first, then by how long the bike has been quiet (the SQL order;
    // the sort is stable).
    const quiet = quietRows
      .map((row) => {
        const sale = salesById.get(row.saleId);
        const arrears = sale ? saleArrears(sale, now) : null;
        return {
          ...row,
          daysSinceSwap: row.lastSwapAt ? wholeDaysBetween(row.lastSwapAt, now) : null,
          overdueAmount: arrears ? fromCents(toCents(arrears.overdueAmount)) : 0,
          daysOverdue: arrears?.daysOverdue ?? 0,
        };
      })
      .sort((a, b) => b.daysOverdue - a.daysOverdue || toCents(b.overdueAmount) - toCents(a.overdueAmount));
    const inStock = stock?.inStock ?? 0;
    const heldBySales = stock?.heldBySales ?? 0;

    return {
      pipeline: {
        reserved: pipeline?.reserved ?? 0,
        delivered: pipeline?.delivered ?? 0,
        paidOff: pipeline?.paidOff ?? 0,
        reservedMedianAgeDays: round(pipeline?.reservedMedianAgeDays, 1),
        reservedOldestAgeDays: pipeline?.oldestReservedAt ? wholeDaysBetween(pipeline.oldestReservedAt, now) : null,
      },
      portfolio: salesPortfolio(delivered, now, t.expectedCollectionDays),
      notRiding: {
        count: quiet.length,
        sales: quiet.slice(0, t.listLimit),
      },
      stock: { bikesInStock: inStock, heldBySales, free: Math.max(0, inStock - heldBySales) },
    };
  }
}
