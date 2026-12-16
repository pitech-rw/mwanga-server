import { apiBadRequest } from '../errors/api-error.js';
import { SalesCodes } from '../errors/codes.js';
import type { SaleStatus } from '../prisma/types.js';

/**
 * Sale lifecycle:
 * - `reserved`: recorded, stock bike held, awaiting the payment needed for handover;
 * - `delivered`: bike handed over (issued from stock), instalments still owed;
 * - `paid_off`: fully paid and handed over;
 * - `cancelled`: abandoned before handover; the bike hold is released.
 */
const TRANSITIONS: Record<SaleStatus, readonly SaleStatus[]> = {
  reserved: ['delivered', 'paid_off', 'cancelled'],
  delivered: ['paid_off'],
  paid_off: [],
  cancelled: [],
};

export function canTransitionSale(from: SaleStatus, to: SaleStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function assertSaleTransition(from: SaleStatus, to: SaleStatus): void {
  if (!canTransitionSale(from, to)) {
    apiBadRequest(SalesCodes.invalidStatusTransition, { params: { from, to } });
  }
}

/** Sales that still hold their bike in warehouse stock. */
export const SALE_HOLDS_BIKE: readonly SaleStatus[] = ['reserved'];

/** Sales that still accept payments. */
export const SALE_ACCEPTS_PAYMENTS: readonly SaleStatus[] = ['reserved', 'delivered'];
