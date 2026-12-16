import { apiBadRequest } from '../errors/api-error.js';
import { ReceiptCodes } from '../errors/codes.js';
import { fromCents, hasAtMostTwoDecimals, toCents } from '../ledger/money.js';

/** 2% unless `AGENT_COMMISSION_RATE_BPS` says otherwise. */
export const DEFAULT_AGENT_COMMISSION_RATE_BPS = 200;

export type AgentCommissionConfig = {
  /** Basis points of the base (200 = 2%). 0 turns commission off. */
  rateBps: number;
  /** Largest commission paid on one top-up, in currency units; `null` means no cap. */
  maxPerTopUp: number | null;
};

export type AgentCommissionQuote = {
  rateBps: number;
  /** What the rate applies to: the cash the agent collected, i.e. the float they gave out. */
  base: number;
  /** Rounded down to the cent, then capped. 0 means no commission is posted. */
  amount: number;
};

function invalidSetting(setting: string): never {
  apiBadRequest(ReceiptCodes.commissionConfigInvalid, { params: { setting } });
}

/**
 * `AGENT_COMMISSION_RATE_BPS` (integer 0–10000, default 200) and the optional `AGENT_COMMISSION_MAX`.
 * A bad value fails the top-up instead of silently paying the wrong commission.
 */
export function readAgentCommissionConfig(): AgentCommissionConfig {
  const rawRate = process.env['AGENT_COMMISSION_RATE_BPS']?.trim();
  const rateBps = rawRate ? Number(rawRate) : DEFAULT_AGENT_COMMISSION_RATE_BPS;
  if (!Number.isInteger(rateBps) || rateBps < 0 || rateBps > 10_000) {
    invalidSetting('AGENT_COMMISSION_RATE_BPS');
  }

  const rawMax = process.env['AGENT_COMMISSION_MAX']?.trim();
  if (!rawMax) {
    return { rateBps, maxPerTopUp: null };
  }
  const maxPerTopUp = Number(rawMax);
  if (!(maxPerTopUp > 0) || !hasAtMostTwoDecimals(maxPerTopUp)) {
    invalidSetting('AGENT_COMMISSION_MAX');
  }
  return { rateBps, maxPerTopUp };
}

/**
 * Commission on one top-up: `rateBps` of the base in integer cents, rounded down so that splitting a
 * top-up can never earn more than doing it in one go, then capped at `maxPerTopUp`.
 */
export function quoteAgentCommission(
  base: number,
  config: AgentCommissionConfig = readAgentCommissionConfig(),
): AgentCommissionQuote {
  const baseCents = Math.max(0, toCents(base));
  let cents = Math.floor((baseCents * config.rateBps) / 10_000);
  if (config.maxPerTopUp != null) {
    cents = Math.min(cents, toCents(config.maxPerTopUp));
  }
  return { rateBps: config.rateBps, base: fromCents(baseCents), amount: fromCents(cents) };
}

/** `200` -> `"2.00%"`, for ledger descriptions. */
export function formatCommissionRate(rateBps: number): string {
  return `${(rateBps / 100).toFixed(2)}%`;
}
