import { presentSafeUser } from '../erasure/present-safe-user.js';

export type UserSummary = {
  id: number;
  username: string;
  firstName: string | null;
  lastName: string | null;
  type: string;
  email: string | null;
  phone: string | null;
  stationId: number | null;
};

type UserRow = {
  id: number;
  username: string;
  firstName: string | null;
  lastName: string | null;
  type: string;
  email: string | null;
  phone: string | null;
  stationId?: number | null;
  passwordHash?: string | null;
  erasedAt?: Date | null;
};

export function toUserSummary(user: UserRow | null | undefined): UserSummary | null {
  if (!user) {
    return null;
  }
  const safe = presentSafeUser(user);
  return {
    id: safe.id,
    username: safe.username,
    firstName: safe.firstName,
    lastName: safe.lastName,
    type: safe.type,
    email: safe.email,
    phone: safe.phone,
    stationId: safe.stationId ?? null,
  };
}