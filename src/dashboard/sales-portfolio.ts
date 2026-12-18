import { fromCents, toCents } from '../ledger/money.js';
import type { SaleStatus } from '../prisma/types.js';
import { buildInstalmentSchedule, saleArrears, type SaleArrears, type ScheduleTerms } from '../sales/sale-schedule.js';
import { ratio, round } from './dashboard-window.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** The sale fields the portfolio needs; money may be Numeric strings straight from the database. */
export type PortfolioSale = ScheduleTerms & {
  id: number;
  status: SaleStatus;
  amountPaid: number | string;
};

/** Portfolio at risk: share of the outstanding balance on sales more than N days late. */
export const PAR_DAYS = [1, 7, 30] as const;

/** Days the oldest unpaid instalment is late; `current` has nothing overdue. */
export const AGING_BUCKETS = ['current', 'upTo7', '8to30', '31to60', '61to90', 'over90'] as const;
export type AgingBucket = (typeof AGING_BUCKETS)[number];

export function agingBucket(arrears: Pick<SaleArrears, 'overdueAmount' | 'daysOverdue'>): AgingBucket {
  if (toCents(arrears.overdueAmount) <= 0) {
    return 'current';
  }
  const days = arrears.daysOverdue;
  if (days <= 7) {
    return 'upTo7';
  }
  if (days <= 30) {
    return '8to30';
  }
  if (days <= 60) {
    return '31to60';
  }
  if (days <= 90) {
    return '61to90';
  }
  return 'over90';
}

/**
 * Credit health of the bikes sold on credit, as of `asOf`. Pass handed-over (`delivered`) sales:
 * nothing is overdue before handover, and a paid-off sale owes nothing.
 *
 * - `par`: balance of sales more than 1, 7 and 30 days late ÷ all outstanding balance.
 * - `collectionRate`: paid ÷ due to date, each sale's payment counted up to what it owed.
 * - `expectedNext`: instalments falling due in the next `expectedDays` days, less what is already paid ahead.
 */
export function salesPortfolio(sales: readonly PortfolioSale[], asOf: Date, expectedDays: number) {
  const horizon = asOf.getTime() + expectedDays * DAY_MS;
  const par = new Map<number, number>(PAR_DAYS.map((days) => [days, 0]));
  const aging = new Map<AgingBucket, { sales: number; balance: number; overdue: number }>(
    AGING_BUCKETS.map((bucket) => [bucket, { sales: 0, balance: 0, overdue: 0 }]),
  );
  let outstanding = 0;
  let overdue = 0;
  let due = 0;
  let paidAgainstDue = 0;
  let expected = 0;

  for (const sale of sales) {
    const arrears = saleArrears(sale, asOf);
    const balance = toCents(arrears.balance);
    const overdueCents = toCents(arrears.overdueAmount);
    const dueCents = toCents(arrears.dueToDate);
    const paid = toCents(arrears.amountPaid);

    outstanding += balance;
    overdue += overdueCents;
    due += dueCents;
    paidAgainstDue += Math.min(paid, dueCents);

    if (overdueCents > 0) {
      for (const days of PAR_DAYS) {
        if (arrears.daysOverdue > days) {
          par.set(days, (par.get(days) ?? 0) + balance);
        }
      }
    }

    const bucket = aging.get(agingBucket(arrears))!;
    bucket.sales += 1;
    bucket.balance += balance;
    bucket.overdue += overdueCents;

    for (const instalment of buildInstalmentSchedule(sale)) {
      const at = instalment.dueDate.getTime();
      if (at > asOf.getTime() && at <= horizon) {
        expected += Math.min(toCents(instalment.amount), Math.max(0, toCents(instalment.cumulativeDue) - paid));
      }
    }
  }

  return {
    sales: sales.length,
    outstanding: fromCents(outstanding),
    overdue: fromCents(overdue),
    collectionRate: round(ratio(paidAgainstDue, due), 4),
    par: Object.fromEntries(PAR_DAYS.map((days) => [`par${days}`, round(ratio(par.get(days) ?? 0, outstanding), 4)])) as Record<
      `par${(typeof PAR_DAYS)[number]}`,
      number | null
    >,
    aging: AGING_BUCKETS.map((bucket) => {
      const totals = aging.get(bucket)!;
      return { bucket, sales: totals.sales, balance: fromCents(totals.balance), overdue: fromCents(totals.overdue) };
    }),
    expectedNext: fromCents(expected),
  };
}
