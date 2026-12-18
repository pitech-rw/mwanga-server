import { describe, expect, it } from 'vitest';
import { dashboardWindow, datesFrom, daysCovered, localDate, ratio, round, seriesDates } from './dashboard-window.js';

const at = (iso: string) => new Date(iso);
const HOUR = 3_600_000;

describe('daysCovered', () => {
  const start = at('2031-03-03T00:00:00Z');

  it('counts a day under way as one day', () => {
    expect(daysCovered(start, at('2031-03-03T01:00:00Z'))).toBe(1);
    expect(daysCovered(start, at('2031-03-03T14:05:00Z'))).toBe(1);
  });

  it('counts whole days, and a later day once two hours of it have passed', () => {
    expect(daysCovered(start, at('2031-03-04T00:00:00Z'))).toBe(1);
    expect(daysCovered(start, at('2031-03-04T01:59:00Z'))).toBe(1);
    expect(daysCovered(start, at('2031-03-05T14:05:00Z'))).toBe(3);
    expect(daysCovered(start, at('2031-04-02T00:00:00Z'))).toBe(30);
  });

  it('does not count an extra day for a daylight-saving hour', () => {
    expect(daysCovered(start, new Date(start.getTime() + 25 * HOUR))).toBe(1);
    expect(daysCovered(start, new Date(start.getTime() + (31 * 24 + 1) * HOUR))).toBe(31);
  });

  it('is at least one', () => {
    expect(daysCovered(start, start)).toBe(1);
  });
});

describe('dashboardWindow', () => {
  const now = at('2031-03-10T12:00:00Z');

  it('stops a running period at now', () => {
    const window = dashboardWindow({ from: '2031-03-10T00:00:00Z', to: '2031-03-11T00:00:00Z' }, now);
    expect(window.asOf).toEqual(now);
    expect(window.timeZone).toBe('UTC');
  });

  it('stops a past period at its end', () => {
    const window = dashboardWindow({ from: '2031-03-01T00:00:00Z', to: '2031-03-02T00:00:00Z', tz: 'Africa/Kigali' }, now);
    expect(window.asOf).toEqual(at('2031-03-02T00:00:00Z'));
    expect(window.timeZone).toBe('Africa/Kigali');
  });

  it('has no bounds for all time', () => {
    const window = dashboardWindow({}, now);
    expect(window.from).toBeNull();
    expect(window.to).toBeNull();
    expect(window.asOf).toEqual(now);
  });
});

describe('calendar dates', () => {
  it('reads the date in the time zone, not UTC', () => {
    expect(localDate(at('2031-01-01T23:30:00Z'), 'Africa/Kigali')).toBe('2031-01-02');
    expect(localDate(at('2031-01-01T23:30:00Z'), 'UTC')).toBe('2031-01-01');
  });

  it('lists every date between two dates, both included', () => {
    expect(datesFrom('2031-02-27', '2031-03-02')).toEqual(['2031-02-27', '2031-02-28', '2031-03-01', '2031-03-02']);
    expect(datesFrom('2031-03-02', '2031-03-01')).toEqual([]);
  });

  it('covers a period up to the day it has reached', () => {
    // Kigali is UTC+2: 2 Jan 00:00 to 5 Jan 00:00 local, end exclusive.
    expect(seriesDates(at('2031-01-01T22:00:00Z'), at('2031-01-04T22:00:00Z'), 'Africa/Kigali')).toEqual([
      '2031-01-02',
      '2031-01-03',
      '2031-01-04',
    ]);
    expect(seriesDates(null, at('2031-01-04T22:00:00Z'), 'UTC')).toEqual([]);
  });
});

describe('ratio and round', () => {
  it('is unknown, not zero, when there is nothing to divide by', () => {
    expect(ratio(3, 0)).toBeNull();
    expect(ratio(0, 4)).toBe(0);
    expect(round(ratio(1, 3), 4)).toBe(0.3333);
    expect(round(null)).toBeNull();
    expect(round(Number.NaN)).toBeNull();
  });
});
