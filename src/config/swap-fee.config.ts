import { apiBadRequest } from '../errors/api-error.js';
import { SwapsCodes } from '../errors/codes.js';

function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

function socValue(soc: number, fullBatteryFee: number): number {
  return roundMoney((soc / 100) * fullBatteryFee);
}

export function getSwapMaxIncomingSoc(): number {
  const raw = process.env['SWAP_MAX_INCOMING_SOC']?.trim();
  if (!raw) {
    return 20;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
    apiBadRequest(SwapsCodes.swapFeeQuoteInvalid);
  }
  return parsed;
}

export function getSwapFullBatteryFee(): number {
  const raw = process.env['SWAP_FULL_BATTERY_FEE']?.trim();
  if (!raw) {
    apiBadRequest(SwapsCodes.swapFullBatteryFeeUnset);
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    apiBadRequest(SwapsCodes.swapFullBatteryFeeUnset);
  }
  return parsed;
}

export type SwapFeeQuote = {
  fullBatteryFee: number;
  incomingSoc: number;
  outgoingSoc: number;
  incomingValue: number;
  outgoingValue: number;
  fee: number;
};

export function calculateSwapFeeFromSoc(
  incomingSoc: number,
  outgoingSoc: number,
  fullBatteryFee?: number,
): SwapFeeQuote {
  const rate = fullBatteryFee ?? getSwapFullBatteryFee();

  if (
    !Number.isFinite(incomingSoc) ||
    !Number.isFinite(outgoingSoc) ||
    incomingSoc < 0 ||
    incomingSoc > 100 ||
    outgoingSoc < 0 ||
    outgoingSoc > 100
  ) {
    apiBadRequest(SwapsCodes.swapFeeQuoteInvalid);
  }

  const incomingValue = socValue(incomingSoc, rate);
  const outgoingValue = socValue(outgoingSoc, rate);
  const fee = roundMoney(Math.max(0, outgoingValue - incomingValue));

  return {
    fullBatteryFee: rate,
    incomingSoc,
    outgoingSoc,
    incomingValue,
    outgoingValue,
    fee,
  };
}