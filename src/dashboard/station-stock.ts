import { BATTERY_STATUS_NON_ASSIGNABLE } from '../batteries/battery-status.js';
import { DASHBOARD_THRESHOLDS } from './dashboard-thresholds.js';
import { INT, TEXT_COL, atParam, csvParam, type Db } from './dashboard-sql.js';
import { hoursBefore } from './dashboard-window.js';

export type StationStock = {
  stationId: number;
  code: string;
  name: string;
  status: string;
  chargingCapacity: number;
  /** Packs on the station's shelf (any status). */
  packs: number;
  /** `available`: can be handed to a rider now. */
  ready: number;
  charging: number;
  /** Charging and not updated for `staleChargingHours`. */
  staleCharging: number;
  outOfService: number;
};

/** Packs on each station's shelf now, by readiness. Every station is listed, empty ones with zeros. */
export async function stationStock(db: Db, now: Date): Promise<StationStock[]> {
  const staleBefore = atParam(hoursBefore(now, DASHBOARD_THRESHOLDS.staleChargingHours));
  const outOfService = csvParam(BATTERY_STATUS_NON_ASSIGNABLE);
  return db.query(
    db.raw.sql`
      SELECT st."id" AS "stationId",
             st."code" AS "code",
             st."name" AS "name",
             st."status" AS "status",
             st."chargingCapacity" AS "chargingCapacity",
             COUNT(b."id")::int AS "packs",
             COUNT(b."id") FILTER (WHERE b."status" = 'available')::int AS "ready",
             COUNT(b."id") FILTER (WHERE b."status" = 'charging')::int AS "charging",
             COUNT(b."id") FILTER (WHERE b."status" = 'charging' AND b."updatedAt" < ${staleBefore})::int AS "staleCharging",
             COUNT(b."id") FILTER (WHERE b."status"::text = ANY(string_to_array(${outOfService}, ',')))::int AS "outOfService"
        FROM "public"."Station" st
        LEFT JOIN "public"."Battery" b ON b."stationId" = st."id"
       GROUP BY st."id", st."code", st."name", st."status", st."chargingCapacity"
       ORDER BY st."name", st."id"`
      .returnsRow({
        stationId: INT,
        code: TEXT_COL,
        name: TEXT_COL,
        status: TEXT_COL,
        chargingCapacity: INT,
        packs: INT,
        ready: INT,
        charging: INT,
        staleCharging: INT,
        outOfService: INT,
      })
      .build(),
  );
}
