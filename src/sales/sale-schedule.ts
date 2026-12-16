import { centsToNumeric, toCents } from '../ledger/money.js';
import type { InstalmentFrequency, SalePaymentPlan, SaleStatus } from '../prisma/types.js';

/** The sale fields the schedule depends on. Money may come as Numeric strings from the database. */
export type ScheduleTerms = {
  paymentPlan: SalePaymentPlan;
  totalPrice: number | string;
  depositAmount: number | string;
  instalmentAmount: number | string | null;
  instalmentFrequency: InstalmentFrequency | null;
  instalmentCount: number | null;
  firstDueDate: Date | null;
};

export type ScheduledInstalment = {
  number: number;
  dueDate: Date;
  amount: string;
  /** Deposit plus every instalment up to and including this one. */
  cumulativeDue: string;
};

export type SaleArrears = {
  /** What should have been paid by `asOf` (deposit + instalments due). */
  dueToDate: string;
  amountPaid: string;
  balance: string;
  overdueAmount: string;
  /** Due date of the first instalment not yet fully covered, if any. */
  nextDueDate: Date | null;
  daysOverdue: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Adds whole months in UTC, clamping to the month's last day (31 Jan + 1 month = 28/29 Feb). */
export function addMonthsUtc(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = Math.min(date.getUTCDate(), lastDay);
  return new Date(
    Date.UTC(year, month, day, date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds(), date.getUTCMilliseconds()),
  );
}

export function instalmentDueDate(first: Date, frequency: InstalmentFrequency, index: number): Date {
  switch (frequency) {
    case 'daily':
      return new Date(first.getTime() + index * DAY_MS);
    case 'weekly':
      return new Date(first.getTime() + index * 7 * DAY_MS);
    case 'monthly':
      return addMonthsUtc(first, index);
    default: {
      const _exhaustive: never = frequency;
      return _exhaustive;
    }
  }
}

/**
 * Instalments after the deposit. Every instalment is `instalmentAmount` except the last, which takes
 * whatever is left so the schedule sums exactly to `totalPrice − depositAmount`.
 * A full-payment sale has no instalments.
 */
export function buildInstalmentSchedule(terms: ScheduleTerms): ScheduledInstalment[] {
  if (
    terms.paymentPlan !== 'instalment' ||
    terms.instalmentAmount == null ||
    terms.instalmentFrequency == null ||
    terms.instalmentCount == null ||
    terms.firstDueDate == null
  ) {
    return [];
  }

  const depositCents = toCents(terms.depositAmount);
  const financedCents = toCents(terms.totalPrice) - depositCents;
  const eachCents = toCents(terms.instalmentAmount);
  const schedule: ScheduledInstalment[] = [];
  let cumulative = depositCents;
  let remaining = financedCents;

  for (let i = 0; i < terms.instalmentCount && remaining > 0; i++) {
    const isLast = i === terms.instalmentCount - 1;
    const amount = isLast ? remaining : Math.min(eachCents, remaining);
    remaining -= amount;
    cumulative += amount;
    schedule.push({
      number: i + 1,
      dueDate: instalmentDueDate(terms.firstDueDate, terms.instalmentFrequency, i),
      amount: centsToNumeric(amount),
      cumulativeDue: centsToNumeric(cumulative),
    });
  }
  return schedule;
}

/**
 * Where the buyer stands on `asOf`. Nothing is overdue until the bike is handed over: before that
 * the deposit is a condition of handover, not a debt.
 */
export function saleArrears(
  terms: ScheduleTerms & { status: SaleStatus; amountPaid: number | string },
  asOf: Date,
): SaleArrears {
  const totalCents = toCents(terms.totalPrice);
  const paidCents = toCents(terms.amountPaid);
  const schedule = buildInstalmentSchedule(terms);

  let dueCents: number;
  if (terms.paymentPlan === 'full') {
    dueCents = totalCents;
  } else {
    dueCents = toCents(terms.depositAmount);
    for (const instalment of schedule) {
      if (instalment.dueDate.getTime() <= asOf.getTime()) {
        dueCents = toCents(instalment.cumulativeDue);
      }
    }
  }

  const firstUncovered = schedule.find((instalment) => toCents(instalment.cumulativeDue) > paidCents);
  const tracksArrears = terms.status === 'delivered';
  const overdueCents = tracksArrears ? Math.max(0, dueCents - paidCents) : 0;
  const daysOverdue =
    overdueCents > 0 && firstUncovered
      ? Math.max(0, Math.floor((asOf.getTime() - firstUncovered.dueDate.getTime()) / DAY_MS))
      : 0;

  return {
    dueToDate: centsToNumeric(dueCents),
    amountPaid: centsToNumeric(paidCents),
    balance: centsToNumeric(Math.max(0, totalCents - paidCents)),
    overdueAmount: centsToNumeric(overdueCents),
    nextDueDate: terms.status === 'delivered' || terms.status === 'reserved' ? (firstUncovered?.dueDate ?? null) : null,
    daysOverdue,
  };
}
