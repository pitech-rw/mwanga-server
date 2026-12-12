import { describe, expect, it } from 'vitest';
import { aggregateSwapperSwapStats, type SwapperSwapRow } from './swapper-stats.js';

const now = new Date('2026-12-12T12:00:00Z');
const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

const swap = (overrides: Partial<SwapperSwapRow>): SwapperSwapRow => ({
  swapperId: 1,
  status: 'completed',
  completedAt: daysAgo(1),
  createdAt: daysAgo(1),
  ...overrides,
});

describe('aggregateSwapperSwapStats', () => {
  it('counts statuses per swapper and skips swaps without one', () => {
    const stats = aggregateSwapperSwapStats(
      [
        swap({}),
        swap({ completedAt: daysAgo(45), createdAt: daysAgo(45) }),
        swap({ status: 'assigned', completedAt: null, createdAt: daysAgo(0) }),
        swap({ status: 'initiated', completedAt: null }),
        swap({ status: 'failed', completedAt: null }),
        swap({ status: 'cancelled', completedAt: null }),
        swap({ status: 'reversed' }),
        swap({ swapperId: 2 }),
        swap({ swapperId: null }),
      ],
      now,
    );

    expect(stats.get(1)).toEqual({
      total: 7,
      completed: 2,
      completedLast30Days: 1,
      inProgress: 2,
      failed: 2,
      lastSwapAt: daysAgo(0),
    });
    expect(stats.get(2)?.total).toBe(1);
    expect(stats.size).toBe(2);
  });

  it('uses completedAt over createdAt for the latest swap', () => {
    const stats = aggregateSwapperSwapStats(
      [swap({ createdAt: daysAgo(10), completedAt: daysAgo(2) }), swap({ createdAt: daysAgo(5), completedAt: daysAgo(4) })],
      now,
    );
    expect(stats.get(1)?.lastSwapAt).toEqual(daysAgo(2));
  });
});
