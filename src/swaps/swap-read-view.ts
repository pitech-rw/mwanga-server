import { toUserSummary } from '../api/user-summary.js';
import {
  toRiderSummary,
  type RiderSummary,
  type RiderWalletSummary,
} from '../api/rider-summary.js';
import type { SwapReadRow } from './swap-read.query.js';
import { toSwapOperateView, type SwapOperateView } from './swap-operate-view.js';

export type { RiderSummary as SwapRiderSummary, RiderWalletSummary as SwapRiderWalletSummary };

export type SwapBatterySummary = {
  id: number;
  serialNumber: string;
  soc: number;
};

export type SwapBikeSummary = {
  id: number;
  plateNumber: string;
  serialNumber: string;
  model: string;
};

export type SwapStationSummary = {
  id: number;
  code: string;
  name: string;
};

export type SwapCardSummary = {
  id: number;
  serialNumber: string;
};

export type SwapReadingSummary = {
  direction: string;
  soc: number;
};

export type SwapReadView = SwapOperateView & {
  cardId: number;
  swapperId: number | null;
  paymentReference: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  assignedAt: Date | null;
  collectedAt: Date | null;
  installedAt: Date | null;
  completedAt: Date | null;
  failedAt: Date | null;
  cancelledAt: Date | null;
  rider: RiderSummary | null;
  swapper: ReturnType<typeof toUserSummary>;
  station: SwapStationSummary | null;
  bike: SwapBikeSummary | null;
  card: SwapCardSummary | null;
  oldBattery: SwapBatterySummary | null;
  newBattery: SwapBatterySummary | null;
  readings: SwapReadingSummary[];
};

export function toSwapReadView(row: SwapReadRow): SwapReadView {
  const base = toSwapOperateView(row);

  return {
    ...base,
    cardId: row.cardId,
    swapperId: row.swapperId,
    paymentReference: row.paymentReference,
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    assignedAt: row.assignedAt,
    collectedAt: row.collectedAt,
    installedAt: row.installedAt,
    completedAt: row.completedAt,
    failedAt: row.failedAt,
    cancelledAt: row.cancelledAt,
    rider: toRiderSummary(row.user),
    swapper: toUserSummary(row.swapper),
    station: row.station
      ? { id: row.station.id, code: row.station.code, name: row.station.name }
      : null,
    bike: row.bike
      ? {
          id: row.bike.id,
          plateNumber: row.bike.plateNumber,
          serialNumber: row.bike.serialNumber,
          model: row.bike.model,
        }
      : null,
    card: row.card ? { id: row.card.id, serialNumber: row.card.serialNumber } : null,
    oldBattery: row.oldBattery
      ? { id: row.oldBattery.id, serialNumber: row.oldBattery.serialNumber, soc: row.oldBattery.soc }
      : null,
    newBattery: row.newBattery
      ? { id: row.newBattery.id, serialNumber: row.newBattery.serialNumber, soc: row.newBattery.soc }
      : null,
    readings: (row.readings ?? []).map((reading) => ({
      direction: reading.direction,
      soc: reading.soc,
    })),
  };
}