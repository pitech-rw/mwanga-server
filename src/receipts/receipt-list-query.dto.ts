import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';
import { ReconciliationRangeQueryDto } from '../reconciliation/reconciliation-range.dto.js';

export class ReceiptListQueryDto extends ReconciliationRangeQueryDto {
  @ApiProperty({ description: 'The agent whose top-up receipts to list' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  agentId!: number;
}
