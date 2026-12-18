import type { SwapRevenueQueryDto } from '../reconciliation/reconciliation-range.dto.js';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
/**
 * A day under way counts as a day once this much of it has passed. It also keeps a 25-hour
 * daylight-saving day, or a 31-day month that contains one, from counting a day too many.
 */
const PARTIAL_DAY_GRACE_MS = 2 * HOUR_MS;

export type DashboardWindow = {
  /** Requested start; null for all time. */
  from: Date | null;
  /** Requested end (exclusive); null for all time. */
  to: Date | null;
  /** Where the period stops "so far": `to`, or now when `to` is later. Rolling windows end here. */
  asOf: Date;
  timeZone: string;
};

export function dashboardWindow(query: SwapRevenueQueryDto, now: Date = new Date()): DashboardWindow {
  const from = query.from ? new Date(query.from) : null;
  const to = query.to ? new Date(query.to) : null;
  return {
    from,
    to,
    asOf: to && to.getTime() < now.getTime() ? to : now,
    timeZone: query.tz ?? 'UTC',
  };
}

/**
 * Whole days from `start` to `asOf`, at least 1. A day under way counts once two hours of it have
 * passed, so "today" is one day and "this week" on Wednesday afternoon is three.
 */
export function daysCovered(start: Date, asOf: Date): number {
  return Math.max(1, Math.ceil((asOf.getTime() - start.getTime() - PARTIAL_DAY_GRACE_MS) / DAY_MS));
}

export function daysBefore(instant: Date, days: number): Date {
  return new Date(instant.getTime() - days * DAY_MS);
}

export function daysAfter(instant: Date, days: number): Date {
  return new Date(instant.getTime() + days * DAY_MS);
}

export function hoursBefore(instant: Date, hours: number): Date {
  return new Date(instant.getTime() - hours * HOUR_MS);
}

export function minutesBefore(instant: Date, minutes: number): Date {
  return new Date(instant.getTime() - minutes * MINUTE_MS);
}

export function minutesBetween(earlier: Date, later: Date): number {
  return Math.floor((later.getTime() - earlier.getTime()) / MINUTE_MS);
}

export function wholeDaysBetween(earlier: Date, later: Date): number {
  return Math.floor((later.getTime() - earlier.getTime()) / DAY_MS);
}

/** `numerator / denominator`, or null when there is nothing to divide by: a rate of nothing is unknown, not 0. */
export function ratio(numerator: number, denominator: number): number | null {
  return denominator > 0 ? numerator / denominator : null;
}

/** Rounds for the response; null stays null. */
export function round(value: number | null | undefined, digits = 2): number | null {
  if (value == null || !Number.isFinite(value)) {
    return null;
  }
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/** Calendar date (`YYYY-MM-DD`) of an instant in a time zone. */
export function localDate(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/** Every calendar date from `first` to `last`, both included (`YYYY-MM-DD`); empty when `last` is earlier. */
export function datesFrom(first: string, last: string): string[] {
  const dates: string[] = [];
  const cursor = new Date(`${first}T00:00:00Z`);
  const end = new Date(`${last}T00:00:00Z`);
  while (cursor.getTime() <= end.getTime()) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

/**
 * The days a period's daily series covers, in `timeZone`: from the day `start` falls on to the day
 * the period has reached so far. Empty when there is no start (all time with no activity).
 */
export function seriesDates(start: Date | null, asOf: Date, timeZone: string): string[] {
  if (!start || asOf.getTime() <= start.getTime()) {
    return [];
  }
  // `asOf` is exclusive: the last instant in the period is a millisecond earlier.
  return datesFrom(localDate(start, timeZone), localDate(new Date(asOf.getTime() - 1), timeZone));
}
