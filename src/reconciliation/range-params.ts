import { param } from '@prisma/orm-postgres/relational-core/expression';
import type { ReconciliationRangeQueryDto } from './reconciliation-range.dto.js';

export const TIMESTAMPTZ = { codecId: 'pg/timestamptz-date@1' } as const;
export const INT4 = { codecId: 'pg/int4@1' } as const;
export const TEXT = { codecId: 'pg/text@1' } as const;

/** Postgres can't hold JS's extreme dates, so an open end is a far-off timestamp instead. */
const RANGE_MIN = new Date('0001-01-01T00:00:00Z');
const RANGE_MAX = new Date('9999-12-31T00:00:00Z');

/** `[from, to)` as timestamp parameters for raw SQL; a missing end is unbounded. */
export function rangeParams(range: ReconciliationRangeQueryDto) {
  return {
    from: param(range.from ? new Date(range.from) : RANGE_MIN, TIMESTAMPTZ),
    to: param(range.to ? new Date(range.to) : RANGE_MAX, TIMESTAMPTZ),
  };
}

/** The range echoed back in report responses. */
export function rangeEcho(range: ReconciliationRangeQueryDto) {
  return { from: range.from ?? null, to: range.to ?? null };
}
