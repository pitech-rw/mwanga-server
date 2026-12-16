import { describe, expect, it } from 'vitest';
import { addMonthsUtc, buildInstalmentSchedule, saleArrears, type ScheduleTerms } from './sale-schedule.js';

const weekly: ScheduleTerms = {
  paymentPlan: 'instalment',
  totalPrice: '1000.00',
  depositAmount: '100.00',
  instalmentAmount: '200.00',
  instalmentFrequency: 'weekly',
  instalmentCount: 5,
  firstDueDate: new Date('2027-01-04T00:00:00Z'),
};

describe('buildInstalmentSchedule', () => {
  it('spaces weekly instalments and gives the remainder to the last one', () => {
    const schedule = buildInstalmentSchedule(weekly);
    expect(schedule.map((i) => i.amount)).toEqual(['200.00', '200.00', '200.00', '200.00', '100.00']);
    expect(schedule.map((i) => i.cumulativeDue)).toEqual(['300.00', '500.00', '700.00', '900.00', '1000.00']);
    expect(schedule[1]!.dueDate.toISOString()).toBe('2027-01-11T00:00:00.000Z');
  });

  it('daily and monthly spacing', () => {
    expect(buildInstalmentSchedule({ ...weekly, instalmentFrequency: 'daily' })[2]!.dueDate.toISOString()).toBe(
      '2027-01-06T00:00:00.000Z',
    );
    const monthly = buildInstalmentSchedule({ ...weekly, instalmentFrequency: 'monthly', firstDueDate: new Date('2027-01-31T00:00:00Z') });
    expect(monthly.slice(0, 3).map((i) => i.dueDate.toISOString().slice(0, 10))).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
    ]);
  });

  it('is empty for a full-payment sale', () => {
    expect(buildInstalmentSchedule({ ...weekly, paymentPlan: 'full' })).toEqual([]);
  });
});

describe('addMonthsUtc', () => {
  it('clamps to the last day of shorter months, including leap years', () => {
    expect(addMonthsUtc(new Date('2028-01-31T00:00:00Z'), 1).toISOString().slice(0, 10)).toBe('2028-02-29');
    expect(addMonthsUtc(new Date('2027-11-15T00:00:00Z'), 3).toISOString().slice(0, 10)).toBe('2028-02-15');
  });
});

describe('saleArrears', () => {
  const asOf = new Date('2027-01-20T00:00:00Z'); // after the 1st (Jan 4), 2nd (Jan 11) and 3rd (Jan 18) instalments

  it('tracks what is due to date and what is overdue once handed over', () => {
    const arrears = saleArrears({ ...weekly, status: 'delivered', amountPaid: '300.00' }, asOf);
    expect(arrears).toMatchObject({
      dueToDate: '700.00',
      amountPaid: '300.00',
      balance: '700.00',
      overdueAmount: '400.00',
      daysOverdue: 9, // the 2nd instalment (Jan 11) is the first not covered
    });
    expect(arrears.nextDueDate?.toISOString()).toBe('2027-01-11T00:00:00.000Z');
  });

  it('is never overdue before handover', () => {
    const arrears = saleArrears({ ...weekly, status: 'reserved', amountPaid: '0.00' }, asOf);
    expect(arrears.overdueAmount).toBe('0.00');
    expect(arrears.daysOverdue).toBe(0);
  });

  it('is clear when paid ahead, and closed sales have no next due date', () => {
    expect(saleArrears({ ...weekly, status: 'delivered', amountPaid: '900.00' }, asOf).overdueAmount).toBe('0.00');
    const paidOff = saleArrears({ ...weekly, status: 'paid_off', amountPaid: '1000.00' }, asOf);
    expect(paidOff).toMatchObject({ balance: '0.00', overdueAmount: '0.00', nextDueDate: null });
  });
});
