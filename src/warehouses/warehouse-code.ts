export const WAREHOUSE_CODE_PREFIX = 'WH';

/** Matches warehouse codes, e.g. WH-001 or WH-0001 */
export const WAREHOUSE_CODE_PATTERN = /^WH-\d{3,4}$/;

const MAX_SEQUENCE = 9999;

export function formatWarehouseCode(sequence: number): string {
  if (!Number.isInteger(sequence) || sequence < 1 || sequence > MAX_SEQUENCE) {
    throw new RangeError(`Warehouse sequence must be an integer from 1 to ${MAX_SEQUENCE}`);
  }

  return `${WAREHOUSE_CODE_PREFIX}-${String(sequence).padStart(4, '0')}`;
}

export function parseWarehouseCodeSuffix(code: string): number | null {
  if (!WAREHOUSE_CODE_PATTERN.test(code)) {
    return null;
  }

  const suffix = code.slice(WAREHOUSE_CODE_PREFIX.length + 1);
  return Number.parseInt(suffix, 10);
}

export function nextWarehouseSequenceFromCodes(codes: readonly string[]): number {
  let max = 0;

  for (const code of codes) {
    const suffix = parseWarehouseCodeSuffix(code);
    if (suffix !== null && suffix > max) {
      max = suffix;
    }
  }

  const next = max + 1;
  if (next > MAX_SEQUENCE) {
    throw new RangeError(`Warehouse code sequence exhausted (max ${MAX_SEQUENCE})`);
  }

  return next;
}