import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNumber, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';

export class AssignBatteryDto {
  @IsInt()
  @Min(1)
  swapperId: number;

  @IsNumber()
  userId: number;

  @IsNumber()
  stationId: number;

  @IsNumber()
  bikeId: number;

  @IsOptional()
  @IsNumber()
  fee?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @ApiProperty({
    description:
      'Scanned serial of the pack on the bike. Confirm with **GET /batteries/serial/:serial**; must match the bike’s current battery.',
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
}