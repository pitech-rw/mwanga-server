import { db } from '../prisma/db.js';

type DbLike = Pick<typeof db, 'orm'>;

/** Swap reads for list/detail — relations for labels only (mapped to read views). */
export function buildSwapReadQuery(client: DbLike) {
  return client.orm.public.SwapTransaction.include('user', (user) => user.include('riderWallet'))
    .include('bike')
    .include('station')
    .include('card')
    .include('swapper')
    .include('oldBattery')
    .include('newBattery')
    .include('readings');
}

export type SwapReadRow = NonNullable<Awaited<ReturnType<ReturnType<typeof buildSwapReadQuery>['first']>>>;