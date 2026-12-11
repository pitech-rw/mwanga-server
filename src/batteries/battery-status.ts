/** Packs with SOC above this threshold are **available** when at a station (after charge). */
export const BATTERY_AVAILABLE_SOC_MIN_EXCLUSIVE = 80;

export const BATTERY_STATUS_VALUES = [
  'available',
  'charging',
  'in_use',
  'faulty',
  'grounded',
  'maintenance',
  'retired',
] as const;

export type BatteryStatusValue = (typeof BATTERY_STATUS_VALUES)[number];

/** Out-of-service statuses: such packs cannot be placed on a station or bike and keep their status in the warehouse. */
export const BATTERY_STATUS_NON_ASSIGNABLE = [
  'faulty',
  'grounded',
  'maintenance',
  'retired',
] as const satisfies readonly BatteryStatusValue[];

export function isBatteryNonAssignable(status: string | null | undefined): boolean {
  return (BATTERY_STATUS_NON_ASSIGNABLE as readonly string[]).includes(status ?? '');
}

/** Status applied when a pack is received into warehouse inventory (stock is tracked on InventoryItem). */
export const BATTERY_STATUS_IN_STOCK: BatteryStatusValue = 'available';

export function batteryStatusAtStation(soc: number): BatteryStatusValue {
  return soc > BATTERY_AVAILABLE_SOC_MIN_EXCLUSIVE ? 'available' : 'charging';
}
