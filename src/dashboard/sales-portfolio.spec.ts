import { describe, expect, it } from 'vitest';
import { agingBucket, salesPortfolio, type PortfolioSale } from './sales-portfolio.js';

const asOf = new Date('2031-01-10T12:00:00Z');

function sale(overrides: Partial<PortfolioSale> & Pick<PortfolioSale, 'id'>): PortfolioSale {
  return {
    status: 'delivered',
    paymentPlan: 'instalment',
    totalPrice: '1000.00',
    depositAmount: '100.00',
    instalmentAmount: '10.00',
    instalmentFrequency: 'daily',
    instalmentCount: 90,
    firstDueDate: new Date('2031-01-01T00:00:00Z'),
    amountPaid: '100.00',
    ...overrides,
  };
}

/** Deposit paid, ten daily instalments due (1–10 Jan), none paid: 9 days late on 10 Jan at noon. */
const dailyLate = sale({ id: 1 });

/** Weekly, deposit and the first instalment paid: up to date. */
const weeklyCurrent = sale({
  id: 2,
  totalPrice: '520.00',
  depositAmount: '100.00',
  instalmentAmount: '42.00',
  instalmentFrequency: 'weekly',
  instalmentCount: 10,
  firstDueDate: new Date('2031-01-07T00:00:00Z'),
  amountPaid: '142.00',
});

/** Monthly from 1 Oct, only the deposit paid: four instalments due, 101 days late. */
const monthlyVeryLate = sale({
  id: 3,
  totalPrice: '1200.00',
  depositAmount: '200.00',
  instalmentAmount: '100.00',
  instalmentFrequency: 'monthly',
  instalmentCount: 10,
  firstDueDate: new Date('2030-10-01T00:00:00Z'),
  amountPaid: '200.00',
});

describe('salesPortfolio', () => {
  const portfolio = salesPortfolio([dailyLate, weeklyCurrent, monthlyVeryLate], asOf, 7);

  it('sums the outstanding balance and what is overdue', () => {
    expect(portfolio.sales).toBe(3);
    expect(portfolio.outstanding).toBe(900 + 378 + 1000);
    expect(portfolio.overdue).toBe(100 + 400);
  });

  it('puts a sale in PAR N only when it is more than N days late', () => {
    expect(portfolio.par.par1).toBeCloseTo(1900 / 2278, 4);
    expect(portfolio.par.par7).toBeCloseTo(1900 / 2278, 4);
    expect(portfolio.par.par30).toBeCloseTo(1000 / 2278, 4);
  });

  it('counts each payment only up to what the sale owed', () => {
    expect(portfolio.collectionRate).toBeCloseTo(442 / 942, 4);
  });

  it('ages sales by their oldest unpaid instalment', () => {
    const byBucket = Object.fromEntries(portfolio.aging.map((row) => [row.bucket, row]));
    expect(byBucket['current']).toEqual({ bucket: 'current', sales: 1, balance: 378, overdue: 0 });
    expect(byBucket['upTo7']!.sales).toBe(0);
    expect(byBucket['8to30']).toEqual({ bucket: '8to30', sales: 1, balance: 900, overdue: 100 });
    expect(byBucket['over90']).toEqual({ bucket: 'over90', sales: 1, balance: 1000, overdue: 400 });
  });

  it('expects the instalments falling due in the next days, net of anything paid ahead', () => {
    // Daily: 11–17 Jan (7 × 10). Weekly: 14 Jan (42). Monthly: next due 1 Feb, outside the window.
    expect(portfolio.expectedNext).toBe(70 + 42);

    const paidAhead = salesPortfolio([{ ...weeklyCurrent, amountPaid: '163.00' }], asOf, 7);
    expect(paidAhead.expectedNext).toBe(21);
  });

  it('has unknown rates, not zeros, for an empty portfolio', () => {
    const empty = salesPortfolio([], asOf, 7);
    expect(empty).toMatchObject({ sales: 0, outstanding: 0, overdue: 0, collectionRate: null, expectedNext: 0 });
    expect(empty.par).toEqual({ par1: null, par7: null, par30: null });
  });

  it('sees nothing overdue on a full-payment sale paid in full', () => {
    const paid = salesPortfolio(
      [
        sale({
          id: 4,
          paymentPlan: 'full',
          depositAmount: '1000.00',
          instalmentAmount: null,
          instalmentFrequency: null,
          instalmentCount: null,
          firstDueDate: null,
          amountPaid: '1000.00',
        }),
      ],
      asOf,
      7,
    );
    expect(paid).toMatchObject({ outstanding: 0, overdue: 0, collectionRate: 1 });
  });
});

describe('agingBucket', () => {
  it('splits on the days late of the oldest unpaid instalment', () => {
    expect(agingBucket({ overdueAmount: '0.00', daysOverdue: 0 })).toBe('current');
    expect(agingBucket({ overdueAmount: '5.00', daysOverdue: 0 })).toBe('upTo7');
    expect(agingBucket({ overdueAmount: '5.00', daysOverdue: 7 })).toBe('upTo7');
    expect(agingBucket({ overdueAmount: '5.00', daysOverdue: 8 })).toBe('8to30');
    expect(agingBucket({ overdueAmount: '5.00', daysOverdue: 30 })).toBe('8to30');
    expect(agingBucket({ overdueAmount: '5.00', daysOverdue: 31 })).toBe('31to60');
    expect(agingBucket({ overdueAmount: '5.00', daysOverdue: 90 })).toBe('61to90');
    expect(agingBucket({ overdueAmount: '5.00', daysOverdue: 91 })).toBe('over90');
  });
});
