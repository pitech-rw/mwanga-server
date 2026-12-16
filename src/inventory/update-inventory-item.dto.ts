import { IsNumber, IsOptional, IsString, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';

/**
 * Corrections to a stock item while it sits in a warehouse. Only descriptive fields:
 * location, status and assignments move through the receive / transfer / issue / sale flows.
 */
export class UpdateInventoryItemDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  /** Bike or battery model, depending on the item's kind. */
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  model?: string;

  // Bike only

  /** `null` clears the plate (plates are optional). */
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MinLength(2)
  @MaxLength(40)
  plateNumber?: string | null;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  chassisNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  image?: string;

  // Battery only

  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  serialNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  manufacturer?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  oem?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  batteryType?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  capacity?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  voltage?: number;
}

export const INVENTORY_BIKE_EDIT_FIELDS = ['plateNumber', 'chassisNumber', 'model', 'image'] as const;
export const INVENTORY_BATTERY_EDIT_FIELDS = [
  'serialNumber',
  'manufacturer',
  'oem',
  'model',
  'batteryType',
  'capacity',
  'voltage',
] as const;
