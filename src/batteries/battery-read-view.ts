import type { BatteryStatus } from '../prisma/types.js';
import type { BatteryReadRow } from './battery-read.query.js';

export type BatteryReadStationView = {
  id: number;
  code: string;
  name: string;
};

export type BatteryReadBikeView = {
  id: number;
  plateNumber: string;
  serialNumber: string;
  model: string;
  userId: number | null;
  ownerId: number | null;
};

export type BatteryReadView = {
  id: number;
  serialNumber: string;
  manufacturer: string | null;
  oem: string | null;
  model: string | null;
  capacity: number | null;
  batteryType: string;
  status: BatteryStatus;
  soc: number;
  soh: number;
  cycleCount: number;
  voltage: number | null;
  stationId: number | null;
  createdAt: Date;
  updatedAt: Date;
  station: BatteryReadStationView | null;
  bike: BatteryReadBikeView | null;
};

function numOrNull(value: unknown): number | null {
  if (value == null) {
    return null;
  }
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

export function toBatteryReadView(row: BatteryReadRow): BatteryReadView {
  const station = row.station;
  const bike = row.bike;

  return {
    id: row.id,
    serialNumber: row.serialNumber,
    manufacturer: row.manufacturer,
    oem: row.oem,
    model: row.model,
    capacity: numOrNull(row.capacity),
    batteryType: row.batteryType,
    status: row.status as BatteryStatus,
    soc: row.soc,
    soh: row.soh,
    cycleCount: row.cycleCount,
    voltage: numOrNull(row.voltage),
    stationId: row.stationId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    station: station
      ? {
          id: station.id,
          code: station.code,
          name: station.name,
        }
      : null,
    bike: bike
      ? {
          id: bike.id,
          plateNumber: bike.plateNumber,
          serialNumber: bike.serialNumber,
          model: bike.model,
          userId: bike.userId,
          ownerId: bike.ownerId,
        }
      : null,
  };
}