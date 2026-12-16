import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { PaginationQueryDto } from '../pagination/pagination.dto.js';
import type {
  InstalmentFrequency,
  SalePaymentMethod,
  SalePaymentPlan,
  SaleStatus,
} from '../prisma/types.js';

export const SALE_PAYMENT_PLANS = ['full', 'instalment'] as const satisfies readonly SalePaymentPlan[];
export const INSTALMENT_FREQUENCIES = ['daily', 'weekly', 'monthly'] as const satisfies readonly InstalmentFrequency[];
export const SALE_PAYMENT_METHODS = [
  'cash',
  'mobile_money',
  'bank_transfer',
  'wallet',
] as const satisfies readonly SalePaymentMethod[];
export const SALE_STATUSES = ['reserved', 'delivered', 'paid_off', 'cancelled'] as const satisfies readonly SaleStatus[];

const MONEY = { maxDecimalPlaces: 2 } as const;

/** Price and plan fields shared by create and update. */
class SaleTermsFields {
  @ApiPropertyOptional({ description: 'Amount knocked off the list price', minimum: 0 })
  @IsOptional()
  @IsNumber(MONEY)
  @Min(0)
  discountAmount?: number;

  @ApiPropertyOptional({
    description: 'Paid before handover. Instalment plan: required, 0 ≤ deposit < total. Full plan: omit (= total).',
    minimum: 0,
  })
  @IsOptional()
  @IsNumber(MONEY)
  @Min(0)
  depositAmount?: number;

  @ApiPropertyOptional({ description: 'Instalment plan: amount of each instalment (the last takes the remainder)' })
  @IsOptional()
  @IsNumber(MONEY)
  @Min(0.01)
  instalmentAmount?: number;

  @ApiPropertyOptional({ enum: INSTALMENT_FREQUENCIES })
  @IsOptional()
  @IsIn(INSTALMENT_FREQUENCIES)
  instalmentFrequency?: InstalmentFrequency;

  @ApiPropertyOptional({ minimum: 1, maximum: 1000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  instalmentCount?: number;

  @ApiPropertyOptional({ description: 'Due date of the first instalment (ISO 8601)' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  firstDueDate?: Date;

  @ApiPropertyOptional({ description: 'Warranty length from handover', minimum: 0, maximum: 120 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(120)
  warrantyMonths?: number;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class CreateSaleDto extends SaleTermsFields {
  @ApiProperty({ description: 'Buyer (fleet owner)' })
  @IsInt()
  @Min(1)
  ownerId: number;

  @ApiProperty({ description: 'Bike from warehouse stock; held for this sale until handover or cancel' })
  @IsInt()
  @Min(1)
  bikeId: number;

  @ApiProperty({ enum: SALE_PAYMENT_PLANS })
  @IsIn(SALE_PAYMENT_PLANS)
  paymentPlan: SalePaymentPlan;

  @ApiProperty({ minimum: 0.01 })
  @IsNumber(MONEY)
  @Min(0.01)
  listPrice: number;

  @ApiPropertyOptional({
    description:
      "Intended rider: a rider of the owner's fleet, or the owner's own portal user when the buyer rides the bike",
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  riderUserId?: number;

  @ApiPropertyOptional({
    description: 'Client key (e.g. a UUID per attempt); a retry with the same key returns the original sale',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  idempotencyKey?: string;
}

export class UpdateSaleDto extends SaleTermsFields {
  @ApiPropertyOptional({ enum: SALE_PAYMENT_PLANS })
  @IsOptional()
  @IsIn(SALE_PAYMENT_PLANS)
  paymentPlan?: SalePaymentPlan;

  @ApiPropertyOptional({ minimum: 0.01 })
  @IsOptional()
  @IsNumber(MONEY)
  @Min(0.01)
  listPrice?: number;

  @ApiPropertyOptional({ description: 'Intended rider; null clears it', nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(1)
  riderUserId?: number | null;
}

export class RecordSalePaymentDto {
  @ApiProperty({ minimum: 0.01 })
  @IsNumber(MONEY)
  @Min(0.01)
  amount: number;

  @ApiProperty({
    enum: SALE_PAYMENT_METHODS,
    description: "`wallet` debits the owner's fleet wallet (topped up by agents)",
  })
  @IsIn(SALE_PAYMENT_METHODS)
  method: SalePaymentMethod;

  @ApiPropertyOptional({
    description: 'Receipt number (cash) or provider reference (mobile_money, bank_transfer); required except for wallet',
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  reference?: string;

  @ApiPropertyOptional({ description: 'Client key; a retry with the same key returns the sale unchanged', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  idempotencyKey?: string;
}

export class HandoverSaleDto {
  @ApiProperty({ description: 'Battery from warehouse stock to mount on the bike (stays a company asset)' })
  @IsInt()
  @Min(1)
  batteryId: number;

  @ApiPropertyOptional({
    description: "Rider to put on the bike; defaults to the sale's intended rider. null hands over without a rider.",
    nullable: true,
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(1)
  riderUserId?: number | null;
}

export class CancelSaleDto {
  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason: string;

  @ApiPropertyOptional({ description: 'Refund every payment back to where it came from', default: false })
  @IsOptional()
  @IsBoolean()
  refund?: boolean;
}

export class ListSalesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: SALE_STATUSES })
  @IsOptional()
  @IsIn(SALE_STATUSES)
  status?: SaleStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  ownerId?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  salesManagerId?: number;

  @ApiPropertyOptional({ description: 'Sales of this bike (its sale history)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  bikeId?: number;

  @ApiPropertyOptional({ description: 'Only handed-over sales with instalments past due' })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true' || value === '1')
  @IsBoolean()
  overdue?: boolean;
}
