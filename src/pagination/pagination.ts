import type { Response } from 'express';
import { apiBadRequest } from '../errors/api-error.js';
import { PaginationCodes } from '../errors/codes.js';

export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 100;
export const NEXT_CURSOR_HEADER = 'X-Next-Cursor';

/** Rows are paged newest first on `(createdAt, id)`: `createdAt` alone is not unique. */
type Keyed = { id: number; createdAt: Date };
type Position = { createdAt: Date; id: number };

/** `null` means the caller did not ask for a page: return the whole list, as before. */
export type PageRequest = { limit: number; after: Position | null };

export type Page<T> = { items: T[]; nextCursor: string | null };

export function toPageRequest(query: { limit?: number; cursor?: string }): PageRequest | null {
  if (query.limit === undefined && query.cursor === undefined) {
    return null;
  }
  return {
    limit: query.limit ?? DEFAULT_PAGE_SIZE,
    after: query.cursor !== undefined ? decodeCursor(query.cursor) : null,
  };
}

export function encodeCursor(row: Keyed): string {
  return Buffer.from(JSON.stringify([row.createdAt.toISOString(), row.id])).toString('base64url');
}

export function decodeCursor(cursor: string): Position {
  try {
    const value: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    if (Array.isArray(value) && value.length === 2 && typeof value[0] === 'string' && Number.isInteger(value[1])) {
      const createdAt = new Date(value[0]);
      if (!Number.isNaN(createdAt.getTime())) {
        return { createdAt, id: value[1] as number };
      }
    }
  } catch {
    // Falls through to the error below.
  }
  apiBadRequest(PaginationCodes.invalidCursor);
}

/** Newest first; `id` breaks ties between rows created in the same millisecond. */
function newestFirst(a: Keyed, b: Keyed): number {
  return b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id;
}

function toPage<T extends Keyed>(rows: T[], limit: number): Page<T> {
  const items = rows.slice(0, limit);
  const last = items[items.length - 1];
  return { items, nextCursor: rows.length > limit && last ? encodeCursor(last) : null };
}

/** The subset of an ORM collection that paging uses. */
type PageableCollection = {
  orderBy(selection: unknown): PageableCollection;
  cursor(values: Position): PageableCollection;
  limit(n: number): PageableCollection;
  all(): PromiseLike<Keyed[]>;
};

type RowOf<C extends { all(): PromiseLike<readonly unknown[]> }> = Awaited<ReturnType<C['all']>>[number];

/**
 * Lists a filtered, unordered ORM collection.
 *
 * - No page requested: the whole list, newest first, exactly as the endpoint returned it before.
 * - Page requested: one keyset page in SQL (`ORDER BY createdAt DESC, id DESC LIMIT n + 1`), so
 *   memory and response time don't grow with the table.
 */
export async function listPage<C extends { all(): PromiseLike<readonly Keyed[]> }>(
  collection: C,
  request: PageRequest | null,
): Promise<Page<RowOf<C>>> {
  const query = collection as unknown as PageableCollection;
  if (!request) {
    const rows = await query.orderBy((row: { createdAt: { desc(): unknown } }) => row.createdAt.desc()).all();
    return { items: rows as RowOf<C>[], nextCursor: null };
  }

  let ordered = query.orderBy([
    (row: { createdAt: { desc(): unknown } }) => row.createdAt.desc(),
    (row: { id: { desc(): unknown } }) => row.id.desc(),
  ]);
  if (request.after) {
    ordered = ordered.cursor(request.after);
  }
  const rows = await ordered.limit(request.limit + 1).all();
  return toPage(rows, request.limit) as Page<RowOf<C>>;
}

/**
 * Pages a list already in memory, in the same order and with the same cursor as {@link listPage}.
 * For scoped lists merged from several queries (one station's or one user's rows), which stay small.
 */
export function pageRows<T extends Keyed>(rows: T[], request: PageRequest | null): Page<T> {
  if (!request) {
    return { items: rows, nextCursor: null };
  }
  const after = request.after;
  // Strictly after the cursor in newest-first order (the cursor row itself was on the last page).
  const remaining = [...rows]
    .sort(newestFirst)
    .filter((row) => !after || newestFirst(after, row) < 0);
  return toPage(remaining, request.limit);
}

export function mapPage<T, U>(page: Page<T>, fn: (item: T) => U): Page<U> {
  return { items: page.items.map(fn), nextCursor: page.nextCursor };
}

/** Sets `X-Next-Cursor` when another page follows and returns the rows as the response body. */
export function sendPage<T>(res: Response, page: Page<T>): T[] {
  if (page.nextCursor) {
    res.setHeader(NEXT_CURSOR_HEADER, page.nextCursor);
  }
  return page.items;
}
