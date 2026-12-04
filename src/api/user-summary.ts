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
  nationalId: string | null;
  lastLoginAt: string | null;
  image: string | null;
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
  nationalId?: string | null;
  lastLoginAt?: Date | string | null;
  image?: string | null;
  passwordHash?: string | null;
  erasedAt?: Date | null;
};

export function toUserSummary(user: UserRow | null | undefined): UserSummary | null {
  if (!user) {
    return null;
  }
  const safe = presentSafeUser(user);
  const lastLoginAt =
    safe.lastLoginAt instanceof Date
      ? safe.lastLoginAt.toISOString()
      : typeof safe.lastLoginAt === "string"
        ? safe.lastLoginAt
        : null;

  return {
    id: safe.id,
    username: safe.username,
    firstName: safe.firstName,
    lastName: safe.lastName,
    type: safe.type,
    email: safe.email,
    phone: safe.phone,
    stationId: safe.stationId ?? null,
    nationalId: typeof safe.nationalId === "string" ? safe.nationalId : null,
    lastLoginAt,
    image: typeof safe.image === "string" ? safe.image : null,
  };
}