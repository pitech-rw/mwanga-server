import { IsDateString, IsOptional } from 'class-validator';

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
