import { toUserSummary } from '../api/user-summary.js';

type CardReadRow = {
  id: number;
  token: string;
  serialNumber: string;
  type: string;
  status: string;
  userId: number | null;
  createdAt: Date;
  updatedAt: Date;
  user?: Parameters<typeof toUserSummary>[0];
};

export type CardReadView = {
  id: number;
  token: string;
  serialNumber: string;
  type: string;
  status: string;
  userId: number | null;
  createdAt: Date;
  updatedAt: Date;
  rider: ReturnType<typeof toUserSummary>;
};

export function toCardReadView(row: CardReadRow): CardReadView {
  return {
    id: row.id,
    token: row.token,
    serialNumber: row.serialNumber,
    type: row.type,
    status: row.status,
    userId: row.userId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    rider: toUserSummary(row.user),
  };
}