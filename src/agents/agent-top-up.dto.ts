import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class AgentTopUpDto {
  @IsInt()
  @Min(1)
  walletId: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount: number;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  idempotencyKey?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  discountCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  @IsOptional()
  @IsIn(['fr', 'en'])
  locale?: 'fr' | 'en';
}

export class TopUpTargetQueryDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  q: string;
}

/** Body for **POST /agents/top-up-targets/nfc**: the token read from the customer's NFC card. */
export class TopUpTargetNfcDto {
  @ApiProperty({
    description: 'Token read from the tapped NFC card (`NfcCard.token`).',
    example: '04A2B3C4D5E680',
    minLength: 1,
    maxLength: 200,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  nfcToken: string;
}
