import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { NFC_CARD_STATUSES, type NfcCardStatus } from './card-usability.js';

export class CreateCardDto {
  @ApiProperty({ minLength: 6, maxLength: 200 })
  @IsString()
  @MinLength(6)
  @MaxLength(200)
  token: string;

  @ApiProperty({ minLength: 3, maxLength: 120 })
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  serialNumber: string;

  @ApiProperty({ minLength: 2, maxLength: 30, example: 'nfc' })
  @IsString()
  @MinLength(2)
  @MaxLength(30)
  type: string;

  @ApiPropertyOptional({ enum: NFC_CARD_STATUSES, default: 'active' })
  @IsOptional()
  @IsIn(NFC_CARD_STATUSES)
  status?: NfcCardStatus;

  @ApiPropertyOptional({
    description: 'ISO date-time after which the card no longer works for swaps. Omit for no expiry. Must be in the future.',
    example: '2027-12-31T23:59:00.000Z',
  })
  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  userId?: number;
}
