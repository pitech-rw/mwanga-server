import { describe, expect, it } from 'vitest';
import { documentYear, formatReceiptNumber, nextSequenceValue } from './receipt-sequence.js';

describe('formatReceiptNumber', () => {
  it('pads sequence to six digits', () => {
    expect(formatReceiptNumber('TU', 2026, 42)).toBe('TU-2026-000042');
  });
});

describe('nextSequenceValue', () => {
  it('counts on within the same year', () => {
    expect(nextSequenceValue({ year: 2026, lastValue: 41 }, 2026)).toEqual({ year: 2026, value: 42 });
  });

  it('restarts at 1 in a new year', () => {
    expect(nextSequenceValue({ year: 2026, lastValue: 4812 }, 2027)).toEqual({ year: 2027, value: 1 });
  });

  it('never goes back to an earlier year', () => {
    expect(nextSequenceValue({ year: 2027, lastValue: 3 }, 2026)).toEqual({ year: 2027, value: 4 });
  });
});

describe('documentYear', () => {
  it('uses the receipt time zone, not UTC', () => {
    const newYearInKigali = new Date('2026-12-31T22:30:00.000Z');
    expect(documentYear(newYearInKigali, 'Africa/Kigali')).toBe(2027);
    expect(documentYear(newYearInKigali, 'UTC')).toBe(2026);
  });
});
