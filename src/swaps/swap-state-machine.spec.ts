import { describe, expect, it } from 'vitest';
import { canTransition, isOpenSwapStatus, SWAP_COMPLETE_ACTIONS } from './swap-state-machine.js';

describe('swap state machine', () => {
  it('allows the happy path and failure exits from assigned', () => {
    expect(canTransition('assigned', 'completed')).toBe(true);
    expect(canTransition('assigned', 'failed')).toBe(true);
    expect(canTransition('assigned', 'cancelled')).toBe(true);
  });

  it('forbids leaving a terminal state', () => {
    for (const from of ['failed', 'cancelled', 'reversed'] as const) {
      for (const to of ['assigned', 'completed', 'failed', 'cancelled'] as const) {
        expect(canTransition(from, to)).toBe(false);
      }
    }
  });

  it('cannot cancel/fail a completed swap, only reverse it via refund', () => {
    expect(canTransition('completed', 'cancelled')).toBe(false);
    expect(canTransition('completed', 'failed')).toBe(false);
    expect(canTransition('completed', 'completed')).toBe(false);
    expect(canTransition('completed', 'reversed')).toBe(true);
  });

  it('cannot complete a cancelled swap or skip assignment', () => {
    expect(canTransition('cancelled', 'completed')).toBe(false);
    expect(canTransition('initiated', 'completed')).toBe(false);
  });

  it('only exposes the simplified actions', () => {
    expect([...SWAP_COMPLETE_ACTIONS]).toEqual(['completed', 'failed', 'cancelled']);
    expect(isOpenSwapStatus('assigned')).toBe(true);
    expect(isOpenSwapStatus('completed')).toBe(false);
  });
});
