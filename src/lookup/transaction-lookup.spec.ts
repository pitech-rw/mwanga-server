import { describe, expect, it } from 'vitest';
import { lookupCandidates } from './transaction-lookup.service.js';

describe('lookupCandidates', () => {
  it('tries a receipt or sale number as typed, then upper-cased', () => {
    expect(lookupCandidates('  tu-2026-000026 ')).toEqual(['tu-2026-000026', 'TU-2026-000026']);
    expect(lookupCandidates('SL-2026-000003')).toEqual(['SL-2026-000003']);
  });

  it('keeps the ltx_ prefix lower case and upper-cases the rest', () => {
    expect(lookupCandidates('LTX_01ma2jt28zn622bc6m40hdrr4h')).toEqual([
      'LTX_01ma2jt28zn622bc6m40hdrr4h',
      'ltx_01MA2JT28ZN622BC6M40HDRR4H',
    ]);
    expect(lookupCandidates('ltx_01MA2JT28ZN622BC6M40HDRR4H')).toEqual(['ltx_01MA2JT28ZN622BC6M40HDRR4H']);
  });

  it('tries a payment reference exactly as typed first', () => {
    expect(lookupCandidates('MP241217.1043.a1b2')).toEqual(['MP241217.1043.a1b2', 'MP241217.1043.A1B2']);
    expect(lookupCandidates('   ')).toEqual([]);
  });
});
