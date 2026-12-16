import { IsDateString, IsOptional, IsTimeZone } from 'class-validator';

export class ReconciliationRangeQueryDto {
  /** Inclusive start (ISO date or datetime). */
  @IsOptional()
  @IsDateString()
  from?: string;

  /** Exclusive end (ISO date or datetime). */
  @IsOptional()
  @IsDateString()
  to?: string;
}

export class SwapRevenueQueryDto extends ReconciliationRangeQueryDto {
  /** IANA time zone the daily rows are counted in, e.g. `Africa/Kigali`. Defaults to UTC. */
  @IsOptional()
  @IsTimeZone()
  tz?: string;
}
