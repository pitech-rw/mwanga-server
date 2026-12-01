import { db } from '../prisma/db.js';

type DbLike = Pick<typeof db, 'orm'>;

/** Battery with station and mounted bike only (no rider/owner wallets on bike). */
export function buildBatteryReadQuery(client: DbLike) {
  return client.orm.public.Battery.include('station').include('bike');
}

export type BatteryReadRow = NonNullable<Awaited<ReturnType<ReturnType<typeof buildBatteryReadQuery>['first']>>>;