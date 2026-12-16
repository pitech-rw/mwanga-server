import { HttpException } from '@nestjs/common';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_AGENT_COMMISSION_RATE_BPS,
  formatCommissionRate,
  quoteAgentCommission,
  readAgentCommissionConfig,
} from './agent-commission.js';

const twoPercent = { rateBps: 200, maxPerTopUp: null };
const cents = (amount: number) => Math.round(amount * 100);

describe('quoteAgentCommission', () => {
  it('pays 2% of the cash collected', () => {
    expect(quoteAgentCommission(10, twoPercent)).toEqual({ rateBps: 200, base: 10, amount: 0.2 });
    // A $10 top-up with a $2 company-funded discount: the agent gave out 8.00 of float.
    expect(quoteAgentCommission(8, twoPercent).amount).toBe(0.16);
    expect(quoteAgentCommission(98, twoPercent).amount).toBe(1.96);
  });

  it('rounds down to the cent, so tiny top-ups can earn nothing', () => {
    expect(quoteAgentCommission(0.49, twoPercent).amount).toBe(0);
    expect(quoteAgentCommission(0.5, twoPercent).amount).toBe(0.01);
    expect(quoteAgentCommission(12.34, twoPercent).amount).toBe(0.24); // 0.2468
  });

  it('never pays more for a top-up split into smaller ones', () => {
    const whole = cents(quoteAgentCommission(10, twoPercent).amount);
    const splits = [
      [5, 5],
      [0.25, 9.75],
      [3.33, 3.33, 3.34],
      Array.from({ length: 40 }, () => 0.25),
      Array.from({ length: 1000 }, () => 0.01),
    ];
    for (const parts of splits) {
      const paid = parts.reduce((sum, part) => sum + cents(quoteAgentCommission(part, twoPercent).amount), 0);
      expect(paid).toBeLessThanOrEqual(whole);
    }
  });

  it('applies the per-top-up cap', () => {
    expect(quoteAgentCommission(5000, { rateBps: 200, maxPerTopUp: 50 }).amount).toBe(50);
    expect(quoteAgentCommission(100, { rateBps: 200, maxPerTopUp: 50 }).amount).toBe(2);
  });

  it('pays nothing when the rate is 0', () => {
    expect(quoteAgentCommission(1000, { rateBps: 0, maxPerTopUp: null }).amount).toBe(0);
  });

  it('stays exact on large amounts', () => {
    expect(quoteAgentCommission(1_000_000, twoPercent).amount).toBe(20_000);
    expect(quoteAgentCommission(999_999.99, twoPercent).amount).toBe(19_999.99); // 19999.9998
  });
});

describe('readAgentCommissionConfig', () => {
  afterEach(() => {
    delete process.env['AGENT_COMMISSION_RATE_BPS'];
    delete process.env['AGENT_COMMISSION_MAX'];
  });

  it('defaults to 2% with no cap', () => {
    expect(DEFAULT_AGENT_COMMISSION_RATE_BPS).toBe(200);
    expect(readAgentCommissionConfig()).toEqual({ rateBps: 200, maxPerTopUp: null });
  });

  it('reads the rate and cap from the environment; 0 turns commission off', () => {
    process.env['AGENT_COMMISSION_RATE_BPS'] = '150';
    process.env['AGENT_COMMISSION_MAX'] = '25.50';
    expect(readAgentCommissionConfig()).toEqual({ rateBps: 150, maxPerTopUp: 25.5 });

    process.env['AGENT_COMMISSION_RATE_BPS'] = '0';
    expect(readAgentCommissionConfig().rateBps).toBe(0);
  });

  it.each(['-1', '2.5', '10001', 'abc'])('rejects AGENT_COMMISSION_RATE_BPS=%s', (raw) => {
    process.env['AGENT_COMMISSION_RATE_BPS'] = raw;
    expect(() => readAgentCommissionConfig()).toThrow(HttpException);
  });

  it.each(['0', '-5', '1.234', 'lots'])('rejects AGENT_COMMISSION_MAX=%s', (raw) => {
    process.env['AGENT_COMMISSION_MAX'] = raw;
    expect(() => readAgentCommissionConfig()).toThrow(HttpException);
  });
});

describe('formatCommissionRate', () => {
  it('formats basis points as a percentage', () => {
    expect(formatCommissionRate(200)).toBe('2.00%');
    expect(formatCommissionRate(125)).toBe('1.25%');
  });
});
