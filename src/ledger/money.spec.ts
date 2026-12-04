import { describe, expect, it } from 'vitest';
import { centsToNumeric, fromCents, hasAtMostTwoDecimals, toCents } from './money.js';
import { LedgerService } from './ledger.service.js';

describe('money helpers', () => {
  it('converts to integer cents without float drift', () => {
    expect(toCents(0.1 + 0.2)).toBe(30);
    expect(toCents('19.99')).toBe(1999);
    expect(fromCents(1999)).toBe(19.99);
  });

  it('formats numeric strings', () => {
    expect(centsToNumeric(5)).toBe('0.05');
    expect(centsToNumeric(-1250)).toBe('-12.50');
    expect(centsToNumeric(100000)).toBe('1000.00');
  });

  it('detects sub-cent precision', () => {
    expect(hasAtMostTwoDecimals(12.34)).toBe(true);
    expect(hasAtMostTwoDecimals(0.1 + 0.2)).toBe(true);
    expect(hasAtMostTwoDecimals(12.345)).toBe(false);
  });

  it('extracts inclusive VAT', () => {
    expect(LedgerService.inclusiveVatCents(11800, 1800)).toBe(1800);
    expect(LedgerService.inclusiveVatCents(1000, 0)).toBe(0);
  });
});
