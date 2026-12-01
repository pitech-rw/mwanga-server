import { toUserSummary, type UserSummary } from '../api/user-summary.js';
import type { SwapReadRow } from './swap-read.query.js';
import { toSwapOperateView, type SwapOperateView } from './swap-operate-view.js';

export type SwapRiderWalletSummary = {
  id: number;
  balance: number;
  currency: string;
};

export type SwapRiderSummary = UserSummary & {
  name: string;
  riderWallet: SwapRiderWalletSummary | null;
};

function num(value: unknown): number {
  return typeof value === 'number' ? value : Number(value);
}

function userDisplayName(user: Pick<UserSummary, 'firstName' | 'lastName' | 'username'>): string {
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return name || user.username;
}

function toSwapRiderSummary(user: SwapReadRow['user']): SwapRiderSummary | null {
  const summary = toUserSummary(user);
  if (!summary) {
    return null;
  }

  const wallet = user?.riderWallet;

  return {
    ...summary,
    name: userDisplayName(summary),
    riderWallet: wallet
      ? {
          id: wallet.id,
          balance: num(wallet.balance),
          currency: wallet.currency,
        }
      : null,
  };
}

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
  rider: SwapRiderSummary | null;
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
    rider: toSwapRiderSummary(row.user),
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