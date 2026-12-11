import { apiBadRequest } from '../errors/api-error.js';
import { SwapsCodes } from '../errors/codes.js';

export const NFC_CARD_STATUSES = ['active', 'blocked'] as const;
export type NfcCardStatus = (typeof NFC_CARD_STATUSES)[number];

type CardUsabilityFields = { status: string; expiresAt: Date | null };

/** A card with an expiry at or before `now` is expired; a card without one never expires. */
export function isCardExpired(card: { expiresAt: Date | null }, now: Date = new Date()): boolean {
  return card.expiresAt != null && card.expiresAt.getTime() <= now.getTime();
}

/** Swap gate: card must be `active` (not blocked) and not expired. */
export function assertCardUsable(card: CardUsabilityFields, now: Date = new Date()): void {
  if (card.status !== 'active') {
    apiBadRequest(SwapsCodes.cardInactive);
  }
  if (isCardExpired(card, now)) {
    apiBadRequest(SwapsCodes.cardExpired);
  }
}
