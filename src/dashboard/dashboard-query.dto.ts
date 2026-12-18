import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import { SwapRevenueQueryDto } from '../reconciliation/reconciliation-range.dto.js';

/** `[from, to)` and the time zone days are counted in, as on the Revenue page. */
export class DashboardQueryDto extends SwapRevenueQueryDto {
  @ApiPropertyOptional({
    description:
      'Include the `live` block: state now and the follow-up lists. Send `false` when fetching a period only to compare with it. Default `true`.',
    default: true,
  })
  @IsOptional()
  @Transform(({ value }) => !(value === false || value === 'false' || value === '0'))
  @IsBoolean()
  live?: boolean;
}

/** What the caller may see beyond `dashboard:read`, decided by the controller. */
export type DashboardAccess = {
  /** Holds `reconciliation:read`: revenue and the ledger figures are included. */
  money: boolean;
};
