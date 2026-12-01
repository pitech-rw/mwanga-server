import type { SwapTransaction } from '../prisma/types.js';

/** Minimal swap fields returned by assign and battery-percentage operate endpoints. */
export type SwapOperateView = {
  id: number;
  status: SwapTransaction['status'];
  paymentStatus: SwapTransaction['paymentStatus'];
  fee: number;
  batteryPercentagePhotoUrl: string;
  walletBalanceAfter: number;
  userId: number;
  bikeId: number;
  stationId: number;
  oldBatteryId: number | null;
  newBatteryId: number | null;
};

function num(value: unknown): number {
  return typeof value === 'number' ? value : Number(value);
}

export function toSwapOperateView(row: SwapTransaction): SwapOperateView {
  return {
    id: row.id,
    status: row.status,
    paymentStatus: row.paymentStatus,
    fee: num(row.fee),
    batteryPercentagePhotoUrl: row.batteryPercentagePhotoUrl ?? '',
    walletBalanceAfter: num(row.walletBalanceAfter),
    userId: row.userId,
    bikeId: row.bikeId,
    stationId: row.stationId,
    oldBatteryId: row.oldBatteryId,
    newBatteryId: row.newBatteryId,
  };
}

export type SwapFeeQuoteFinalized = {
  fullBatteryFee: number;
  incomingSoc: number;
  outgoingSoc: number;
  incomingValue: number;
  outgoingValue: number;
  fee: number;
  currency: string;
  feeFinalized: true;
};

/** **POST /swaps/:id/battery-percentage** — no nested user/bike/station relations. */
export type SwapBatteryPercentageResult = {
  swap: SwapOperateView;
  feeQuote: SwapFeeQuoteFinalized;
};