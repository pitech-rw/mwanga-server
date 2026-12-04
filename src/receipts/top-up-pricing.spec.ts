import { afterEach, describe, expect, it } from 'vitest';
import { quoteTopUp } from './top-up-pricing.js';

describe('quoteTopUp', () => {
  afterEach(() => {
    delete process.env['TOPUP_MIN'];
    delete process.env['TOPUP_MAX'];
    delete process.env['TOPUP_STEP'];
    delete process.env['TOPUP_TAX_RATE_BPS'];
    delete process.env['TOPUP_DISCOUNT_JSON'];
  });

  it('credits the full amount; a discount lowers the cash collected (company-paid promo)', () => {
    process.env['TOPUP_DISCOUNT_JSON'] = JSON.stringify({ WELCOME: { amountOff: 2 } });
    const quote = quoteTopUp(100, 'welcome');
    expect(quote.walletCredit).toBe(100);
    expect(quote.discountAmount).toBe(2);
    expect(quote.cashCollected).toBe(98);
    expect(quote.taxAmount).toBe(0);
  });

  it('rejects a discount that would leave nothing to collect', () => {
    process.env['TOPUP_DISCOUNT_JSON'] = JSON.stringify({ FREE: { amountOff: 50 } });
    expect(() => quoteTopUp(50, 'free')).toThrow();
  });

  it('computes inclusive VAT for information without changing wallet credit', () => {
    process.env['TOPUP_TAX_RATE_BPS'] = '1800';
    const quote = quoteTopUp(118);
    expect(quote.taxAmount).toBe(18);
    expect(quote.walletCredit).toBe(118);
    expect(quote.cashCollected).toBe(118);
  });

  it('rejects amounts below configured minimum', () => {
    process.env['TOPUP_MIN'] = '10';
    expect(() => quoteTopUp(9.99)).toThrow();
  });
});