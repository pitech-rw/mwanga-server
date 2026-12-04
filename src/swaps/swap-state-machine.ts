import type { SwapStatus } from '../prisma/types.js';

/**
 * Swap lifecycle:
 *   initiated -> assigned | cancelled
 *   assigned  -> completed | failed | cancelled
 *   completed -> reversed (only via refund)
 * `failed`, `cancelled`, `reversed` are terminal.
 */
const TRANSITIONS: Record<SwapStatus, readonly SwapStatus[]> = {
  initiated: ['assigned', 'cancelled'],
  assigned: ['completed', 'failed', 'cancelled'],
  completed: ['reversed'],
  failed: [],
  cancelled: [],
  reversed: [],
};

export const OPEN_SWAP_STATUSES: readonly SwapStatus[] = ['initiated', 'assigned'];

export const SWAP_COMPLETE_ACTIONS = ['completed', 'failed', 'cancelled'] as const;
export type SwapCompleteAction = (typeof SWAP_COMPLETE_ACTIONS)[number];

export function canTransition(from: SwapStatus, to: SwapStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function isOpenSwapStatus(status: SwapStatus): boolean {
  return OPEN_SWAP_STATUSES.includes(status);
}
