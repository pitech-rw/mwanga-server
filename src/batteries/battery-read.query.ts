import { db } from '../prisma/db.js';

type DbLike = Pick<typeof db, 'orm'>;

/** Battery with station and mounted bike only (no nested rider wallet). */
export function buildBatteryReadQuery(client: DbLike) {
  return client.orm.public.Battery.include('station').include('bike');
}

/** Serial lookup — includes bike rider + wallet (swap assign incoming pack). */
export function buildBatterySerialReadQuery(client: DbLike) {
  return client.orm.public.Battery.include('station').include('bike', (bike) =>
    bike.include('user', (user) => user.include('riderWallet')),
  );
}

export type BatteryReadRow = NonNullable<Awaited<ReturnType<ReturnType<typeof buildBatteryReadQuery>['first']>>>;
export type BatterySerialReadRow = NonNullable<
  Awaited<ReturnType<ReturnType<typeof buildBatterySerialReadQuery>['first']>>
>;