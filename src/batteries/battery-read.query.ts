import { db } from '../prisma/db.js';

/** Battery with station and mounted bike only (no rider/owner wallets on bike). */
export function buildBatteryReadQuery(client: typeof db) {
  return client.orm.public.Battery.include('station').include('bike');
}

export type BatteryReadRow = NonNullable<Awaited<ReturnType<ReturnType<typeof buildBatteryReadQuery>['first']>>>;