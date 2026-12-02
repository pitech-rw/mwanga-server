import type { SwapStatus } from '../prisma/types.js';

export type SwapStatusTimestampField = 'assignedAt' | 'completedAt' | 'failedAt' | 'cancelledAt';

export function statusTimestampsForTransition(
  status: SwapStatus,
  at: Date = new Date(),
): Partial<Record<SwapStatusTimestampField, Date>> {
  switch (status) {
    case 'assigned':
      return { assignedAt: at };
    case 'completed':
      return { completedAt: at };
    case 'failed':
      return { failedAt: at };
    case 'cancelled':
      return { cancelledAt: at };
    default:
      return {};
  }
}
