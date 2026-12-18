import { fromCents, toCents } from '../ledger/money.js';
import { rangeParams } from '../reconciliation/range-params.js';
import type { ReconciliationRangeQueryDto } from '../reconciliation/reconciliation-range.dto.js';
import { INT, NUMERIC, TEXT_COL, type Db } from './dashboard-sql.js';

export type SaleCollections = {
  /** Payments received, all methods. */
  received: number;
  refunded: number;
  /** received − refunded. */
  net: number;
  payments: number;
  byMethod: { method: string; received: number; refunded: number; net: number; payments: number }[];
};

/** Bike-sale payments and refunds recorded in `[from, to)`, by payment method. */
export async function saleCollections(db: Db, range: ReconciliationRangeQueryDto): Promise<SaleCollections> {
  const { from, to } = rangeParams(range);
  const rows = await db.query(
    db.raw.sql`
      SELECT p."method"::text AS "method",
             COALESCE(SUM(p."amount") FILTER (WHERE p."kind" = 'payment'), 0) AS "received",
             COALESCE(SUM(p."amount") FILTER (WHERE p."kind" = 'refund'), 0) AS "refunded",
             COUNT(*) FILTER (WHERE p."kind" = 'payment')::int AS "payments"
        FROM "public"."SalePayment" p
       WHERE p."createdAt" >= ${from} AND p."createdAt" < ${to}
       GROUP BY 1
       ORDER BY 1`
      .returnsRow({ method: TEXT_COL, received: NUMERIC, refunded: NUMERIC, payments: INT })
      .build(),
  );

  const byMethod = rows.map((row) => {
    const received = toCents(row.received);
    const refunded = toCents(row.refunded);
    return {
      method: row.method,
      received: fromCents(received),
      refunded: fromCents(refunded),
      net: fromCents(received - refunded),
      payments: row.payments,
    };
  });
  const received = byMethod.reduce((sum, m) => sum + toCents(m.received), 0);
  const refunded = byMethod.reduce((sum, m) => sum + toCents(m.refunded), 0);
  return {
    received: fromCents(received),
    refunded: fromCents(refunded),
    net: fromCents(received - refunded),
    payments: byMethod.reduce((sum, m) => sum + m.payments, 0),
    byMethod,
  };
}
