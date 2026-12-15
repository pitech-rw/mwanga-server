import type { HttpException } from '@nestjs/common';
import type { Response } from 'express';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PAGE_SIZE,
  NEXT_CURSOR_HEADER,
  decodeCursor,
  encodeCursor,
  pageRows,
  sendPage,
  toPageRequest,
  type Page,
  type PageRequest,
} from './pagination.js';

const errorCode = (fn: () => unknown) => {
  try {
    fn();
  } catch (error) {
    return ((error as HttpException).getResponse() as { code?: string }).code;
  }
  return undefined;
};

const at = (iso: string, id: number) => ({ id, createdAt: new Date(iso) });

/** Walks every page the way a client would, following `nextCursor`. */
function walk<T extends { id: number; createdAt: Date }>(rows: T[], limit: number): number[][] {
  const pages: number[][] = [];
  let request: PageRequest | null = { limit, after: null };
  while (request) {
    const page: Page<T> = pageRows(rows, request);
    pages.push(page.items.map((row) => row.id));
    request = page.nextCursor ? toPageRequest({ limit, cursor: page.nextCursor }) : null;
  }
  return pages;
}

describe('toPageRequest', () => {
  it('returns null (no paging) when neither limit nor cursor is sent', () => {
    expect(toPageRequest({})).toBeNull();
  });

  it('defaults the page size when only a cursor is sent', () => {
    const cursor = encodeCursor(at('2026-01-01T00:00:00Z', 7));
    expect(toPageRequest({ cursor })).toEqual({
      limit: DEFAULT_PAGE_SIZE,
      after: { createdAt: new Date('2026-01-01T00:00:00Z'), id: 7 },
    });
  });
});

describe('cursor encoding', () => {
  it('round-trips createdAt and id', () => {
    const row = at('2026-12-15T10:20:30.456Z', 42);
    expect(decodeCursor(encodeCursor(row))).toEqual(row);
  });

  it.each([
    ['not base64 JSON', 'not-a-cursor'],
    ['wrong shape', Buffer.from(JSON.stringify({ id: 1 })).toString('base64url')],
    ['bad date', Buffer.from(JSON.stringify(['yesterday', 1])).toString('base64url')],
    ['non-integer id', Buffer.from(JSON.stringify(['2026-01-01T00:00:00Z', 1.5])).toString('base64url')],
  ])('rejects a cursor that is %s with pagination.invalidCursor', (_label, cursor) => {
    expect(errorCode(() => decodeCursor(cursor))).toBe('pagination.invalidCursor');
  });
});

describe('pageRows', () => {
  const rows = [
    at('2026-01-03T00:00:00Z', 5),
    at('2026-01-01T00:00:00Z', 1),
    at('2026-01-02T00:00:00Z', 4),
    at('2026-01-02T00:00:00Z', 3), // same millisecond as id 4: id breaks the tie
    at('2026-01-02T00:00:00Z', 2),
  ];

  it('returns the list untouched, in its given order, when not paging', () => {
    expect(pageRows(rows, null)).toEqual({ items: rows, nextCursor: null });
  });

  it('pages newest first, breaking createdAt ties by id, with no gaps or repeats', () => {
    expect(walk(rows, 2)).toEqual([[5, 4], [3, 2], [1]]);
    expect(walk(rows, 3)).toEqual([[5, 4, 3], [2, 1]]);
  });

  it('has no next cursor when the last page is exactly full', () => {
    const page = pageRows(rows, { limit: 5, after: null });
    expect(page.items).toHaveLength(5);
    expect(page.nextCursor).toBeNull();
  });

  it('continues after a cursor even if that row is gone', () => {
    const cursor = encodeCursor(at('2026-01-02T00:00:00Z', 4));
    const remaining = rows.filter((row) => row.id !== 4);
    expect(pageRows(remaining, toPageRequest({ limit: 10, cursor })).items.map((r) => r.id)).toEqual([3, 2, 1]);
  });
});

describe('sendPage', () => {
  const fakeResponse = () => {
    const headers: Record<string, string> = {};
    return {
      headers,
      res: { setHeader: (name: string, value: string) => (headers[name] = value) } as unknown as Response,
    };
  };

  it('sets X-Next-Cursor when another page follows and returns the items', () => {
    const { headers, res } = fakeResponse();
    expect(sendPage(res, { items: [1, 2], nextCursor: 'abc' })).toEqual([1, 2]);
    expect(headers[NEXT_CURSOR_HEADER]).toBe('abc');
  });

  it('sets no header on the last page', () => {
    const { headers, res } = fakeResponse();
    sendPage(res, { items: [1], nextCursor: null });
    expect(headers).toEqual({});
  });
});
