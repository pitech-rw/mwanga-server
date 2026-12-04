import { toUserSummary } from '../api/user-summary.js';
import type { Station } from '../prisma/types.js';
import type { SwapReadView } from '../swaps/swap-read-view.js';

export type StationBatterySummary = {
  id: number;
  serialNumber: string;
  status: string;
  soc: number;
  soh: number;
  voltage: number | null;
  cycleCount: number;
};

export type StationListView = {
  id: number;
  code: string;
  name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  status: string;
  chargingCapacity: number;
  model: string | null;
  photo: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  batteryCount: number;
  transactionCount: number;
  operators: NonNullable<ReturnType<typeof toUserSummary>>[];
};

export type StationDetailView = StationListView & {
  batteries: StationBatterySummary[];
  transactions: SwapReadView[];
};

export type StationListCounts = {
  batteryCount: number;
  transactionCount: number;
};

export function toStationListView(
  station: Station & { operators?: Parameters<typeof toUserSummary>[0][] },
  counts?: StationListCounts,
): StationListView {
  return {
    id: station.id,
    code: station.code,
    name: station.name,
    address: station.address,
    latitude: station.latitude,
    longitude: station.longitude,
    status: station.status,
    chargingCapacity: station.chargingCapacity,
    model: station.model,
    photo: station.photo,
    createdAt: station.createdAt,
    updatedAt: station.updatedAt,
    batteryCount: counts?.batteryCount ?? 0,
    transactionCount: counts?.transactionCount ?? 0,
    operators: (station.operators ?? [])
      .map((operator) => toUserSummary(operator))
      .filter((operator): operator is NonNullable<typeof operator> => operator != null),
  };
}

export function toStationBatterySummary(battery: {
  id: number;
  serialNumber: string;
  status: string;
  soc: number;
  soh: number;
  voltage: number | null;
  cycleCount: number;
}): StationBatterySummary {
  return {
    id: battery.id,
    serialNumber: battery.serialNumber,
    status: battery.status,
    soc: battery.soc,
    soh: battery.soh,
    voltage: battery.voltage,
    cycleCount: battery.cycleCount,
  };
}

export function toStationDetailView(
  station: Station & { operators?: Parameters<typeof toUserSummary>[0][] },
  batteries: StationBatterySummary[],
  transactions: SwapReadView[],
): StationDetailView {
  return {
    ...toStationListView(station),
    batteries,
    transactions,
  };
}