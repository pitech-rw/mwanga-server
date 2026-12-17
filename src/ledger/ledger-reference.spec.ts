import { describe, expect, it } from 'vitest';
import { LEDGER_REFERENCE_PATTERN, newLedgerReference } from './ledger-reference.js';

describe('newLedgerReference', () => {
  it('is ltx_ followed by a 26-character Crockford base32 ULID', () => {
    for (let i = 0; i < 50; i++) {
      expect(newLedgerReference()).toMatch(LEDGER_REFERENCE_PATTERN);
    }
  });

  it('encodes a known time and random bytes like the ULID spec', () => {
    // Time 1469918176385 ms is "01ARYZ6S41" in the ULID spec's own example.
    const bytes = new Uint8Array(10).fill(0xff);
    expect(newLedgerReference(1469918176385, bytes)).toBe('ltx_01ARYZ6S41ZZZZZZZZZZZZZZZZ');
    expect(newLedgerReference(0, new Uint8Array(10))).toBe('ltx_00000000000000000000000000');
  });

  it('sorts later references after earlier ones', () => {
    const a = newLedgerReference(Date.UTC(2026, 11, 17, 10, 0, 0, 0), new Uint8Array(10).fill(0xff));
    const b = newLedgerReference(Date.UTC(2026, 11, 17, 10, 0, 0, 1), new Uint8Array(10));
    expect(a < b).toBe(true);
  });

  it('does not repeat', () => {
    const seen = new Set(Array.from({ length: 1000 }, () => newLedgerReference(1_800_000_000_000)));
    expect(seen.size).toBe(1000);
  });

  it('rejects times outside 48 bits and wrong-sized randomness', () => {
    expect(() => newLedgerReference(-1)).toThrow(RangeError);
    expect(() => newLedgerReference(2 ** 48)).toThrow(RangeError);
    expect(() => newLedgerReference(0, new Uint8Array(9))).toThrow(RangeError);
  });
});
