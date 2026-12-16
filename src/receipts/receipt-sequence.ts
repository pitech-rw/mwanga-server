import type { LedgerTx } from '../ledger/ledger.service.js';
import { readReceiptSequencePrefix, readSaleSequencePrefix } from './receipt-config.js';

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

export async function allocateReceiptNumberInTx(
  tx: LedgerTx,
  issuedAt: Date,
  sequence: NumberSequence = TOP_UP_RECEIPT_SEQUENCE,
): Promise<string> {
  const prefix = sequence.prefix();
  const year = issuedAt.getUTCFullYear();

  // The row is created at boot (`ensureReceiptSequence`); the lock serializes concurrent issuers so
  // two documents can never be handed the same number.
  let row = await tx.orm.public.ReceiptSequence.where({ id: sequence.id }).forNoKeyUpdate().first();
  if (!row) {
    row = await tx.orm.public.ReceiptSequence.create({
      id: sequence.id,
      prefix,
      lastValue: 0,
    });
  }

  const next = row.lastValue + 1;
  await tx.orm.public.ReceiptSequence.where({ id: sequence.id }).update({
    prefix,
    lastValue: next,
  });

  return formatReceiptNumber(prefix, year, next);
}
