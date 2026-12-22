/**
 * Cut-offs behind the dashboard's "needs attention" lists. Every response echoes them, so the labels
 * the web shows ("fewer than 2 ready packs") always match what the server counted.
 */
export const DASHBOARD_THRESHOLDS = {
  /** An active station with fewer ready (`available`) packs than this is short of stock. */
  lowStockReadyPacks: 2,
  /**
   * A pack `charging` at a station and not updated for this long. Nothing moves a pack from `charging`
   * to `available` except a manual SOC or status edit, so these packs are usually charged but hidden.
   */
  staleChargingHours: 4,
  /** An `initiated` or `assigned` swap open this long. An assigned swap holds a pack `in_use`. */
  staleOpenSwapMinutes: 30,
  /** A rider who swapped in the last `lapsedLookbackDays` but not in the last `lapsedQuietDays` has lapsed. */
  lapsedQuietDays: 7,
  lapsedLookbackDays: 30,
  /** Riders who swapped this recently count as active for wallet cover. */
  activeRiderDays: 30,
  /** An active bike, or a bike sold on credit, with no completed swap for this many days is idle. */
  idleBikeDays: 7,
  /** Active cards that expire within this many days. */
  cardExpiryDays: 30,
  /** Packs below this state of health (%) go on the replacement watchlist. */
  replacementSoh: 75,
  /** Days of top-ups behind an agent's average daily cash collected (the low-float check). */
  agentFloatLookbackDays: 7,
  /** Instalments falling due within this many days count as expected collections. */
  expectedCollectionDays: 7,
  /** Rows in each follow-up list; the counts beside them are never capped. */
  listLimit: 50,
} as const;

export type DashboardThresholds = typeof DASHBOARD_THRESHOLDS;
