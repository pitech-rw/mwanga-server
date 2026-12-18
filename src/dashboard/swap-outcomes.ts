import { rangeParams } from '../reconciliation/range-params.js';
import type { ReconciliationRangeQueryDto } from '../reconciliation/reconciliation-range.dto.js';
import { FLOAT_OR_NULL, INT, TIMESTAMP_OR_NULL, type Db } from './dashboard-sql.js';
import { ratio, round } from './dashboard-window.js';

export type SwapOutcomes = {
  /** Swaps completed in the period (`completedAt`); a later refund keeps them here. */
  completed: number;
  /** Of those, refunded since (status `reversed`). */
  refunded: number;
  /** Swaps that failed in the period (`failedAt`). */
  failed: number;
  /** Swaps cancelled in the period (`cancelledAt`), before or after a pack was assigned. */
  cancelled: number;
  /** completed ÷ (completed + failed + cancelled); null when no swap ended in the period. */
  completionRate: number | null;
  /** Distinct riders with a completed swap in the period. */
  activeRiders: number;
  /** Average SOC points handed over per completed swap (outgoing − incoming). */
  avgSocDelivered: number | null;
  /** Average energy handed over (kWh) where both packs have a capacity; see `kwhCoverage`. */
  avgKwhDelivered: number | null;
  /** Share of completed swaps whose energy is known. */
  kwhCoverage: number | null;
  /** Median minutes from pack assignment to completion. */
  medianMinutesToComplete: number | null;
  /** First completion in the period; for all time, the first swap ever. */
  firstCompletedAt: Date | null;
};

/**
 * How swaps ended in `[from, to)`, each counted by the timestamp of its own outcome. One pass over
 * the swaps that ended in the period.
 */
export async function swapOutcomes(db: Db, range: ReconciliationRangeQueryDto): Promise<SwapOutcomes> {
  const { from, to } = rangeParams(range);
  const row = await db
    .query(
      db.raw.sql`
        SELECT COUNT(*) FILTER (WHERE s."completedAt" >= ${from} AND s."completedAt" < ${to})::int AS "completed",
               COUNT(*) FILTER (WHERE s."completedAt" >= ${from} AND s."completedAt" < ${to}
                                  AND s."status" = 'reversed')::int AS "refunded",
               COUNT(*) FILTER (WHERE s."failedAt" >= ${from} AND s."failedAt" < ${to})::int AS "failed",
               COUNT(*) FILTER (WHERE s."cancelledAt" >= ${from} AND s."cancelledAt" < ${to})::int AS "cancelled",
               COUNT(DISTINCT s."userId") FILTER (WHERE s."completedAt" >= ${from}
                                                    AND s."completedAt" < ${to})::int AS "activeRiders",
               (AVG(s."outgoingSoc" - s."incomingSoc")
                  FILTER (WHERE s."completedAt" >= ${from} AND s."completedAt" < ${to}))::float8 AS "avgSocDelivered",
               (AVG((s."outgoingSoc" * nb."capacity" - s."incomingSoc" * ob."capacity") / 100.0)
                  FILTER (WHERE s."completedAt" >= ${from} AND s."completedAt" < ${to}))::float8 AS "avgKwhDelivered",
               COUNT(*) FILTER (WHERE s."completedAt" >= ${from} AND s."completedAt" < ${to}
                                  AND s."outgoingSoc" IS NOT NULL AND s."incomingSoc" IS NOT NULL
                                  AND nb."capacity" IS NOT NULL AND ob."capacity" IS NOT NULL)::int AS "kwhSwaps",
               (percentile_cont(0.5) WITHIN GROUP (ORDER BY (EXTRACT(EPOCH FROM (s."completedAt" - s."assignedAt")) / 60.0)::float8)
                  FILTER (WHERE s."completedAt" >= ${from} AND s."completedAt" < ${to}
                            AND s."assignedAt" IS NOT NULL))::float8 AS "medianMinutesToComplete",
               MIN(s."completedAt") FILTER (WHERE s."completedAt" >= ${from}
                                              AND s."completedAt" < ${to}) AS "firstCompletedAt"
          FROM "public"."SwapTransaction" s
          LEFT JOIN "public"."Battery" nb ON nb."id" = s."newBatteryId"
          LEFT JOIN "public"."Battery" ob ON ob."id" = s."oldBatteryId"
         WHERE (s."completedAt" >= ${from} AND s."completedAt" < ${to})
            OR (s."failedAt" >= ${from} AND s."failedAt" < ${to})
            OR (s."cancelledAt" >= ${from} AND s."cancelledAt" < ${to})`
        .returnsRow({
          completed: INT,
          refunded: INT,
          failed: INT,
          cancelled: INT,
          activeRiders: INT,
          avgSocDelivered: FLOAT_OR_NULL,
          avgKwhDelivered: FLOAT_OR_NULL,
          kwhSwaps: INT,
          medianMinutesToComplete: FLOAT_OR_NULL,
          firstCompletedAt: TIMESTAMP_OR_NULL,
        })
        .build(),
    )
    .first();

  const completed = row?.completed ?? 0;
  const failed = row?.failed ?? 0;
  const cancelled = row?.cancelled ?? 0;
  return {
    completed,
    refunded: row?.refunded ?? 0,
    failed,
    cancelled,
    completionRate: round(ratio(completed, completed + failed + cancelled), 4),
    activeRiders: row?.activeRiders ?? 0,
    avgSocDelivered: round(row?.avgSocDelivered),
    avgKwhDelivered: round(row?.avgKwhDelivered, 3),
    kwhCoverage: round(ratio(row?.kwhSwaps ?? 0, completed), 4),
    medianMinutesToComplete: round(row?.medianMinutesToComplete, 1),
    firstCompletedAt: row?.firstCompletedAt ?? null,
  };
}
