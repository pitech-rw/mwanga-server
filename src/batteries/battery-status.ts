/** Packs with SOC above this threshold are **available** when at a station (after charge). */
export const BATTERY_AVAILABLE_SOC_MIN_EXCLUSIVE = 80;

export const BATTERY_STATUS_VALUES = [
  'offline',
  'available',
  'charging',
  'in_use',
  'faulty',
] as const;

export type BatteryStatusValue = (typeof BATTERY_STATUS_VALUES)[number];

/** Status applied when a pack is received into warehouse inventory (stock is tracked on InventoryItem). */
export const BATTERY_STATUS_IN_STOCK: BatteryStatusValue = 'available';

export function batteryStatusAtStation(soc: number): BatteryStatusValue {
  return soc > BATTERY_AVAILABLE_SOC_MIN_EXCLUSIVE ? 'available' : 'charging';
}