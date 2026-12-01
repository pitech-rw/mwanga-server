import { db } from '../prisma/db.js';

type DbLike = Pick<typeof db, 'orm'>;

export function buildBikeReadQuery(client: DbLike) {
  return client.orm.public.Bike.include('user').include('owner').include('currentBattery');
}

export type BikeReadRow = NonNullable<Awaited<ReturnType<ReturnType<typeof buildBikeReadQuery>['first']>>>;