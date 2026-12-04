export const BIKE_STATUS_VALUES = ['available', 'reserved', 'active'] as const;

export type BikeStatusValue = (typeof BIKE_STATUS_VALUES)[number];

export const BIKE_STATUS_DEFAULT: BikeStatusValue = 'available';