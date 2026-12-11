import { toUserSummary } from '../api/user-summary.js';

type OwnerReadRow = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  status: string;
  userId: number | null;
  isRider: boolean;
  createdAt: Date;
  updatedAt: Date;
  portalUser?: Parameters<typeof toUserSummary>[0];
  wallet?: { id: number; balance: unknown; currency: string } | null;
};

export type OwnerWalletSummary = {
  id: number;
  balance: number;
  currency: string;
};

export type OwnerReadView = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  status: string;
  userId: number | null;
  isRider: boolean;
  createdAt: Date;
  updatedAt: Date;
  portalUser: ReturnType<typeof toUserSummary>;
  wallet: OwnerWalletSummary | null;
};

function num(value: unknown): number {
  return typeof value === 'number' ? value : Number(value);
}

export function toOwnerReadView(row: OwnerReadRow): OwnerReadView {
  const wallet = row.wallet;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    status: row.status,
    userId: row.userId,
    isRider: row.isRider,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    portalUser: toUserSummary(row.portalUser),
    wallet: wallet
      ? {
          id: wallet.id,
          balance: num(wallet.balance),
          currency: wallet.currency,
        }
      : null,
  };
}