import type { LedgerTx } from '../ledger/ledger.service.js';
import { readReceiptSequencePrefix, readReceiptTimezone, readSaleSequencePrefix } from './receipt-config.js';

/** A numbered document series, stored as one `ReceiptSequence` row. */
export type NumberSequence = { id: number; prefix: () => string };

/** Agent top-up receipts (TU-2026-000001). */
export const TOP_UP_RECEIPT_SEQUENCE: NumberSequence = { id: 1, prefix: readReceiptSequencePrefix };

/** Bike sales (SL-2026-000001). */
export const SALE_NUMBER_SEQUENCE: NumberSequence = { id: 2, prefix: readSaleSequencePrefix };

export function formatReceiptNumber(prefix: string, year: number, sequence: number): string {
  const padded = String(sequence).padStart(6, '0');
  return `${prefix}-${year}-${padded}`;
}

/** Calendar year of `date` in `timeZone` (receipts are dated in local time, not UTC). */
export function documentYear(date: Date, timeZone: string = readReceiptTimezone()): number {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric' }).format(date));
}

/**
 * The next number of a series that restarts every year. The year never goes back: a document
 * issued with a clock behind the counter's year keeps counting in that year.
 */
export function nextSequenceValue(
  current: { year: number; lastValue: number },
  issuedYear: number,
): { year: number; value: number } {
  if (issuedYear > current.year) {
    return { year: issuedYear, value: 1 };
  }
  return { year: current.year, value: current.lastValue + 1 };
}

export async function allocateReceiptNumberInTx(
  tx: LedgerTx,
  issuedAt: Date,
  sequence: NumberSequence = TOP_UP_RECEIPT_SEQUENCE,
): Promise<string> {
  const prefix = sequence.prefix();
  const issuedYear = documentYear(issuedAt);

  // The row is created at boot (`ensureReceiptSequence`); the lock serializes concurrent issuers so
  // two documents can never be handed the same number.
  let row = await tx.orm.public.ReceiptSequence.where({ id: sequence.id }).forNoKeyUpdate().first();
  if (!row) {
    row = await tx.orm.public.ReceiptSequence.create({
      id: sequence.id,
      prefix,
      year: issuedYear,
      lastValue: 0,
    });
  }

  const next = nextSequenceValue(row, issuedYear);
  await tx.orm.public.ReceiptSequence.where({ id: sequence.id }).update({
    prefix,
    year: next.year,
    lastValue: next.value,
  });

  return formatReceiptNumber(prefix, next.year, next.value);
}
