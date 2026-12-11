import { HttpException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { assertCardUsable, isCardExpired } from './card-usability.js';

const codeOf = (fn: () => void) => {
  try {
    fn();
    return null;
  } catch (error) {
    return ((error as HttpException).getResponse() as { code?: string }).code;
  }
};

describe('card usability', () => {
  const now = new Date('2026-12-11T12:00:00.000Z');
  const later = new Date('2026-12-11T12:00:01.000Z');
  const earlier = new Date('2026-12-11T11:59:59.000Z');

  it('accepts an active card with no expiry or a future expiry', () => {
    expect(codeOf(() => assertCardUsable({ status: 'active', expiresAt: null }, now))).toBeNull();
    expect(codeOf(() => assertCardUsable({ status: 'active', expiresAt: later }, now))).toBeNull();
  });

  it('rejects a blocked card', () => {
    expect(codeOf(() => assertCardUsable({ status: 'blocked', expiresAt: null }, now))).toBe('swaps.cardInactive');
  });

  it('rejects a card expiring at or before now', () => {
    expect(codeOf(() => assertCardUsable({ status: 'active', expiresAt: now }, now))).toBe('swaps.cardExpired');
    expect(codeOf(() => assertCardUsable({ status: 'active', expiresAt: earlier }, now))).toBe('swaps.cardExpired');
    expect(isCardExpired({ expiresAt: now }, now)).toBe(true);
    expect(isCardExpired({ expiresAt: null }, now)).toBe(false);
  });
});
