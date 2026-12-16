import { toUserSummary } from '../api/user-summary.js';
import type { BikeStatusValue } from './bike-status.js';
import type { BikeReadRow } from './bike-read.query.js';

export type BikeOwnerSummary = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  status: string;
};

export type BikeBatterySummary = {
  id: number;
  serialNumber: string;
  soc: number;
  soh: number;
  status: string;
};

export type BikeReadView = {
  id: number;
  plateNumber: string | null;
  chassisNumber: string | null;
  serialNumber: string | null;
  model: string;
  image: string | null;
  status: BikeStatusValue;
  ownerId: number | null;
  userId: number | null;
  currentBatteryId: number | null;
  createdAt: Date;
  updatedAt: Date;
  rider: ReturnType<typeof toUserSummary>;
  owner: BikeOwnerSummary | null;
  currentBattery: BikeBatterySummary | null;
};

export function toBikeReadView(row: BikeReadRow): BikeReadView {
  const owner = row.owner;
  const pack = row.currentBattery;

  return {
    id: row.id,
    plateNumber: row.plateNumber,
    chassisNumber: row.chassisNumber,
    serialNumber: row.serialNumber,
    model: row.model,
    image: row.image,
    status: row.status,
    ownerId: row.ownerId,
    userId: row.userId,
    currentBatteryId: row.currentBatteryId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    rider: toUserSummary(row.user),
    owner: owner
      ? {
          id: owner.id,
          name: owner.name,
          email: owner.email,
          phone: owner.phone,
          status: owner.status,
        }
      : null,
    currentBattery: pack
      ? {
          id: pack.id,
          serialNumber: pack.serialNumber,
          soc: pack.soc,
          soh: pack.soh,
          status: pack.status,
        }
      : null,
  };
}