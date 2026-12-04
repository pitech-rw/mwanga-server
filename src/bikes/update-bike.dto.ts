import { IsIn, IsInt, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { BIKE_STATUS_VALUES } from './bike-status.js';

export class UpdateBikeDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(40)
  plateNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  chassisNumber?: string;

  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  serialNumber?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  model?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  image?: string;

  @IsOptional()
  @IsIn(BIKE_STATUS_VALUES)
  status?: (typeof BIKE_STATUS_VALUES)[number];

  @IsOptional()
  @IsInt()
  ownerId?: number | null;

  @IsOptional()
  @IsInt()
  userId?: number | null;

  @IsOptional()
  currentBatteryId?: number | null;
}
