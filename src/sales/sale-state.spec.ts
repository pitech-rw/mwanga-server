import { describe, expect, it } from 'vitest';
import { canTransitionSale } from './sale-state.js';

describe('sale status transitions', () => {
  it('a reserved sale can be handed over (part- or fully paid) or cancelled', () => {
    expect(canTransitionSale('reserved', 'delivered')).toBe(true);
    expect(canTransitionSale('reserved', 'paid_off')).toBe(true);
    expect(canTransitionSale('reserved', 'cancelled')).toBe(true);
  });

  it('a handed-over sale can only be paid off; it can no longer be cancelled', () => {
    expect(canTransitionSale('delivered', 'paid_off')).toBe(true);
    expect(canTransitionSale('delivered', 'cancelled')).toBe(false);
    expect(canTransitionSale('delivered', 'delivered')).toBe(false);
  });

  it('paid-off and cancelled sales are final', () => {
    for (const to of ['reserved', 'delivered', 'paid_off', 'cancelled'] as const) {
      expect(canTransitionSale('paid_off', to)).toBe(false);
      expect(canTransitionSale('cancelled', to)).toBe(false);
    }
  });
});
