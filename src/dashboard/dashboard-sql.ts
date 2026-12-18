import { param } from '@prisma/orm-postgres/relational-core/expression';
import { INT4, TEXT, TIMESTAMPTZ } from '../reconciliation/range-params.js';
import type { PrismaService } from '../prisma.service.js';

/** The database handle the dashboard queries run on (the app's, or a test transaction cast to it). */
export type Db = PrismaService['db'];

export const atParam = (instant: Date) => param(instant, TIMESTAMPTZ);
export const intParam = (value: number) => param(value, INT4);
export const textParam = (value: string) => param(value, TEXT);
/**
 * A list of codes (statuses) as one comma-joined parameter, so SQL follows the lists defined in code.
 * Use as `column::text = ANY(string_to_array(${list}, ','))`: array parameters do not render here.
 */
export const csvParam = (values: readonly string[]) => {
  if (values.some((value) => value.includes(','))) {
    throw new RangeError(`A code in ${values.join(' | ')} contains a comma`);
  }
  return param(values.join(','), TEXT);
};

/** Row-spec codecs. Aggregates over no rows (AVG, MIN, percentiles) are NULL, so those are nullable. */
export const INT = 'pg/int4@1' as const;
export const NUMERIC = 'pg/numeric@1' as const;
export const TEXT_COL = 'pg/text@1' as const;
export const TIMESTAMP = 'pg/timestamptz-date@1' as const;
export const FLOAT_OR_NULL = { codecId: 'pg/float8@1', nullable: true } as const;
export const INT_OR_NULL = { codecId: 'pg/int4@1', nullable: true } as const;
export const TEXT_OR_NULL = { codecId: 'pg/text@1', nullable: true } as const;
export const TIMESTAMP_OR_NULL = { codecId: 'pg/timestamptz-date@1', nullable: true } as const;
export const NUMERIC_OR_NULL = { codecId: 'pg/numeric@1', nullable: true } as const;

/** A person's display name; erased users never reach the lists that use it. */
export function fullName(firstName: string | null, lastName: string | null): string {
  return [firstName, lastName].filter((part) => part && part.trim()).join(' ');
}
