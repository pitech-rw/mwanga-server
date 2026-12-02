/**
 * Money helpers. All ledger arithmetic is done in integer cents to avoid float drift
 * between ledger lines and cached balances (both stored as Numeric(10,2)).
 */
export function toCents(amount: number | string): number {
  const value = typeof amount === 'string' ? Number(amount) : amount;
  if (!Number.isFinite(value)) {
    throw new RangeError(`Invalid money amount: ${String(amount)}`);
  }
  return Math.round(value * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

export function centsToNumeric(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/** True when `amount` has at most two decimal places (within float tolerance). */
export function hasAtMostTwoDecimals(amount: number): boolean {
  return Number.isFinite(amount) && Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-6;
}
