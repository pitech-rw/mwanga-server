import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class AssignBatteryDto {
  @ApiPropertyOptional({
    description:
      'Station operator performing the swap. Ignored for swapper accounts (the signed-in swapper is always the operator); required when an admin acts on behalf of a swapper.',
    example: 3,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  swapperId?: number;

  @ApiProperty({ description: 'Rider user id on the bike (swap operator)', example: 12 })
  @IsNumber()
  userId: number;

  @ApiProperty({ example: 1 })
  @IsNumber()
  stationId: number;

  @ApiProperty({ example: 5 })
  @IsNumber()
  bikeId: number;

  @ApiProperty({
    description:
      'Tapped NFC card: `card.id` from **POST /swaps/nfc-tap**. Must be an active card assigned to `userId`; recorded on the swap.',
    example: 7,
  })
  @IsInt()
  @Min(1)
  cardId: number;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @ApiProperty({
    description:
      'Serial of the pack on the bike (`serialNumber` from **POST /swaps/nfc-tap** or **GET /batteries/serial/:serial**); must match the bike’s current battery.',
    example: 'BAT-1042',
    maxLength: 200,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  incomingBatterySerialNumber: string;

  @ApiProperty({
    description:
      'Serial of the shelf pack chosen from **GET /stations/:id/available-batteries** (must be `available` at this station).',
    example: 'BAT-2001',
    maxLength: 200,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  outgoingBatterySerialNumber: string;

  @ApiProperty({
    description:
      'Operator-read SOC % on the incoming pack (bike display / label), not from BMS. Must be ≤ `SWAP_MAX_INCOMING_SOC` (default 20). Outgoing SOC is sent at **POST /swaps/:id/battery-percentage**.',
    example: 12,
    minimum: 0,
    maximum: 100,
  })
  @IsInt()
  @Min(0)
  @Max(100)
  incomingSoc: number;

  @ApiPropertyOptional({
    description:
      'Client-generated key (e.g. a UUID) for this assign attempt. Send the same key when retrying after a timeout: the original swap is returned instead of `swaps.swapAlreadyInProgress`. Reusing a key for a different rider, bike, station or pack is `409`.',
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  idempotencyKey?: string;
}