/** Swap counts for one swapper, as shown in the back-office Swappers directory. */
export type SwapperSwapStats = {
  /** Swaps the swapper took part in, whatever their status. */
  total: number;
  completed: number;
  /** Completed in the 30 days before `now`. */
  completedLast30Days: number;
  /** Still `initiated` or `assigned`. */
  inProgress: number;
  /** `failed` or `cancelled`. */
  failed: number;
  /** Latest `completedAt`, or `createdAt` for swaps that never completed; null when there are none. */
  lastSwapAt: Date | null;
};

export type SwapperSwapRow = {
  swapperId: number | null;
  status: string;
  completedAt: Date | null;
  createdAt: Date;
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function emptySwapperSwapStats(): SwapperSwapStats {
  return {
    total: 0,
    completed: 0,
    completedLast30Days: 0,
    inProgress: 0,
    failed: 0,
    lastSwapAt: null,
  };
}

/** Group swap rows by `swapperId`. Rows without a swapper are skipped. */
export function aggregateSwapperSwapStats(
  swaps: readonly SwapperSwapRow[],
  now: Date = new Date(),
): Map<number, SwapperSwapStats> {
  const since = now.getTime() - 30 * DAY_MS;
  const bySwapper = new Map<number, SwapperSwapStats>();

  for (const swap of swaps) {
    if (swap.swapperId == null) {
      continue;
    }
    let stats = bySwapper.get(swap.swapperId);
    if (!stats) {
      stats = emptySwapperSwapStats();
      bySwapper.set(swap.swapperId, stats);
    }

    stats.total += 1;
    if (swap.status === 'completed') {
      stats.completed += 1;
      if (swap.completedAt && swap.completedAt.getTime() >= since) {
        stats.completedLast30Days += 1;
      }
    } else if (swap.status === 'initiated' || swap.status === 'assigned') {
      stats.inProgress += 1;
    } else if (swap.status === 'failed' || swap.status === 'cancelled') {
      stats.failed += 1;
    }

    const at = swap.completedAt ?? swap.createdAt;
    if (!stats.lastSwapAt || at.getTime() > stats.lastSwapAt.getTime()) {
      stats.lastSwapAt = at;
    }
  }

  return bySwapper;
}
