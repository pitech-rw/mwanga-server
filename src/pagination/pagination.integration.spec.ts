import '../load-env.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '../prisma/db.js';
import { listPage, toPageRequest, type Page, type PageRequest } from './pagination.js';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const ROLLBACK = new Error('rollback');

/** Real Postgres (DATABASE_URL). Each test runs in a transaction that is rolled back. */
async function withRollback(fn: (tx: Tx) => Promise<void>) {
  try {
    await db.transaction(async (tx) => {
      await fn(tx);
      throw ROLLBACK;
    });
  } catch (error) {
    if (error !== ROLLBACK) {
      throw error;
    }
  }
}

describe.sequential('listPage keyset pagination in SQL (integration)', { timeout: 60_000 }, () => {
  const ref = `pg${Date.now()}`;

  beforeAll(async () => {
    await db.connect({ url: process.env['DATABASE_URL']! });
  });

  /** 9 batteries at one fixture station: 5 share one millisecond, so `id` must break the ties. */
  async function fixtures(tx: Tx) {
    const o = tx.orm.public;
    const station = await o.Station.create({ code: ref, name: ref });
    const stamps = [
      '2031-02-01T10:00:00.000Z',
      '2031-02-01T10:00:00.000Z',
      '2031-02-01T10:00:00.000Z',
      '2031-02-01T10:00:00.000Z',
      '2031-02-01T10:00:00.000Z',
      '2031-02-02T08:00:00.000Z',
      '2031-01-31T23:59:59.999Z',
      '2031-02-01T10:00:00.001Z',
      '2031-02-01T09:59:59.999Z',
    ];
    for (const [i, stamp] of stamps.entries()) {
      await o.Battery.create({
        serialNumber: `${ref}-${i}`,
        status: 'available',
        soc: 50,
        stationId: station.id,
        createdAt: new Date(stamp),
      });
    }
    return station;
  }

  async function walk(tx: Tx, stationId: number, limit: number) {
    const ids: number[] = [];
    let pages = 0;
    let request: PageRequest | null = { limit, after: null };
    while (request) {
      const page: Page<{ id: number }> = await listPage(tx.orm.public.Battery.where({ stationId }), request);
      pages++;
      expect(page.items.length).toBeLessThanOrEqual(limit);
      ids.push(...page.items.map((row) => row.id));
      request = page.nextCursor ? toPageRequest({ limit, cursor: page.nextCursor }) : null;
    }
    return { ids, pages };
  }

  it('pages through a filtered table newest first, with ties, without gaps or repeats', async () => {
    await withRollback(async (tx) => {
      const station = await fixtures(tx);
      const expected = (
        await tx.orm.public.Battery.where({ stationId: station.id })
          .orderBy([(b) => b.createdAt.desc(), (b) => b.id.desc()])
          .all()
      ).map((b) => b.id);
      expect(expected).toHaveLength(9);

      for (const limit of [1, 2, 4, 9, 10]) {
        const { ids, pages } = await walk(tx, station.id, limit);
        expect(ids).toEqual(expected);
        expect(pages).toBe(Math.max(1, Math.ceil(9 / limit)));
      }
    });
  });

  it('without a page request returns the same rows and order as the unpaged query did', async () => {
    await withRollback(async (tx) => {
      const station = await fixtures(tx);
      const before = await tx.orm.public.Battery.where({ stationId: station.id })
        .orderBy((b) => b.createdAt.desc())
        .all();
      const page = await listPage(tx.orm.public.Battery.where({ stationId: station.id }), null);
      expect(page.nextCursor).toBeNull();
      expect(page.items.map((b) => b.id)).toEqual(before.map((b) => b.id));
    });
  });
});
