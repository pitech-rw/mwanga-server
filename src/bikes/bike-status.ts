export const BIKE_STATUS_VALUES = ['available', 'reserved', 'active'] as const;

export type BikeStatusValue = (typeof BIKE_STATUS_VALUES)[number];

export const BIKE_STATUS_DEFAULT: BikeStatusValue = 'available';
/**
 * Bike status follows who holds the bike:
 * - no owner (warehouse stock) → `available`
 * - issued to a fleet owner, no rider yet → `reserved`
 * - assigned to a rider → `active`
 */
export function bikeStatusForAssignment(bike: {
  ownerId: number | null | undefined;
  userId: number | null | undefined;
}): BikeStatusValue {
  if (bike.userId != null) {
    return 'active';
  }
  if (bike.ownerId != null) {
    return 'reserved';
  }
  return 'available';
}
