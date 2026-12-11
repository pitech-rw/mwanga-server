import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsInt, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { NFC_CARD_STATUSES, type NfcCardStatus } from './card-usability.js';

export class UpdateCardDto {
  @IsOptional()
  @IsString()
  @MinLength(6)
  @MaxLength(200)
  token?: string;

  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  serialNumber?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(30)
  type?: string;

  @ApiPropertyOptional({ enum: NFC_CARD_STATUSES, description: 'Prefer **POST /cards/:id/block** and **/unblock**.' })
  @IsOptional()
  @IsIn(NFC_CARD_STATUSES)
  status?: NfcCardStatus;

  @ApiPropertyOptional({
    nullable: true,
    description: 'ISO date-time after which the card no longer works for swaps; `null` removes the expiry.',
    example: '2027-12-31T23:59:00.000Z',
  })
  @IsOptional()
  @IsDateString()
  expiresAt?: string | null;

  @IsOptional()
  @IsInt()
  userId?: number | null;
}
