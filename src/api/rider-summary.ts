import { toUserSummary, type UserSummary } from './user-summary.js';

export type RiderWalletSummary = {
  id: number;
  balance: number;
  currency: string;
};

export type RiderSummary = UserSummary & {
  name: string;
  riderWallet: RiderWalletSummary | null;
};

type RiderSummaryUserRow = Parameters<typeof toUserSummary>[0] & {
  riderWallet?: { id: number; balance: unknown; currency: string } | null;
};

function num(value: unknown): number {
  return typeof value === 'number' ? value : Number(value);
}

function userDisplayName(user: Pick<UserSummary, 'firstName' | 'lastName' | 'username'>): string {
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return name || user.username;
}

export function toRiderSummary(user: RiderSummaryUserRow | null | undefined): RiderSummary | null {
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