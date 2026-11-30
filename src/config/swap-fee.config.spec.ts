import { describe, expect, it } from 'vitest';
import { calculateSwapFeeAtAssign, calculateSwapFeeFromSoc } from './swap-fee.config.js';

describe('calculateSwapFeeAtAssign', () => {
  it('returns fee 0 and feeFinalized false until outgoing SOC', () => {
    const preview = calculateSwapFeeAtAssign(12, 100);
    expect(preview.fee).toBe(0);
    expect(preview.feeFinalized).toBe(false);
    expect(preview.incomingValue).toBe(12);
  });
});

describe('calculateSwapFeeFromSoc', () => {
  it('charges the SOC value difference against full battery fee', () => {
    const quote = calculateSwapFeeFromSoc(10, 80, 100);
    expect(quote.incomingValue).toBe(10);
    expect(quote.outgoingValue).toBe(80);
    expect(quote.fee).toBe(70);
  });

  it('never returns a negative fee', () => {
    const quote = calculateSwapFeeFromSoc(90, 40, 50);
    expect(quote.fee).toBe(0);
  });

  it('rounds monetary values to two decimals', () => {
    const quote = calculateSwapFeeFromSoc(33, 67, 10);
    expect(quote.incomingValue).toBe(3.3);
    expect(quote.outgoingValue).toBe(6.7);
    expect(quote.fee).toBe(3.4);
  });
});