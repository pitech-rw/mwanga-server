import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

/**
 * Manual swap record (admin). Always created as `initiated`; money fields (`fee`, `paymentStatus`,
 * `walletBalanceAfter`, `paymentReference`) are owned by the ledger and cannot be set here.
 */
export class CreateSwapDto {
  @IsInt()
  @Min(1)
  userId: number;

  @IsInt()
  @Min(1)
  bikeId: number;

  @IsInt()
  @Min(1)
  stationId: number;

  @IsInt()
  @Min(1)
  cardId: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  swapperId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
