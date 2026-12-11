import { toUserSummary, type UserSummary } from '../api/user-summary.js';
import { DEFAULT_CURRENCY } from '../config/default-currency.js';
import { isCardExpired } from './card-usability.js';

type RiderWalletRow = {
  balance: unknown;
  currency?: string | null;
};

type CardUser = NonNullable<Parameters<typeof toUserSummary>[0]> & {
  riderWallet?: RiderWalletRow | null;
};

type CardReadRow = {
  id: number;
  token: string;
  serialNumber: string;
  type: string;
  status: string;
  userId: number | null;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  user?: CardUser | null;
};

export type CardRiderView = UserSummary & {
  wallet: { balance: number; currency: string } | null;
};

export type CardReadView = {
  id: number;
  token: string;
  serialNumber: string;
  type: string;
  status: string;
  userId: number | null;
  expiresAt: Date | null;
  /** `expiresAt` has passed: the card no longer works for swaps. */
  expired: boolean;
  createdAt: Date;
  updatedAt: Date;
  rider: CardRiderView | null;
};

function riderWalletView(wallet: RiderWalletRow | null | undefined): CardRiderView['wallet'] {
  if (!wallet) {
    return null;
  }
  const balance = Number(wallet.balance);
  return {
    balance: Number.isFinite(balance) ? balance : 0,
    currency: typeof wallet.currency === 'string' && wallet.currency.trim() ? wallet.currency : DEFAULT_CURRENCY,
  };
}

export function toCardReadView(row: CardReadRow): CardReadView {
  const summary = toUserSummary(row.user);
  return {
    id: row.id,
    token: row.token,
    serialNumber: row.serialNumber,
    type: row.type,
    status: row.status,
    userId: row.userId,
    expiresAt: row.expiresAt,
    expired: isCardExpired(row),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    rider: summary
      ? {
          ...summary,
          wallet: riderWalletView(row.user?.riderWallet),
        }
      : null,
  };
}