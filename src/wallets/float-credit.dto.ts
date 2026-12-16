import { IsIn, IsInt, IsNumber, IsOptional, IsString, Min, MinLength, MaxLength, ValidateIf } from 'class-validator';

export const FLOAT_FUNDING_METHODS = ['bank_transfer', 'mobile_money', 'cash'] as const;
export type FloatFundingMethodName = (typeof FLOAT_FUNDING_METHODS)[number];

export class FloatCreditDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount: number;

  @IsInt()
  @Min(1)
  companyAccountId: number;

  @IsIn(FLOAT_FUNDING_METHODS)
  fundingMethod: FloatFundingMethodName;

  /** Proof of payment: the bank or mobile-money transaction id, or the receipt number for cash. */
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  externalReference: string;

  @ValidateIf((dto: FloatCreditDto) => dto.fundingMethod === 'mobile_money')
  @IsString()
  @MinLength(6)
  @MaxLength(32)
  payerPhone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
