import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Shelf pack eligible for **POST /swaps/assign** (`outgoingBatterySerialNumber`). */
export class StationAvailableBatteryDto {
  @ApiProperty({ example: 42 })
  id!: number;

  @ApiProperty({ example: 'BAT-2001' })
  serialNumber!: string;

  @ApiProperty({
    description: 'Inventory SOC % (informational only; operator sends `outgoingSoc` at swap photo upload)',
    example: 85,
  })
  soc!: number;

  @ApiPropertyOptional({ description: 'State of health %', example: 98, nullable: true })
  soh!: number | null;

  @ApiPropertyOptional({ example: 52.4, nullable: true })
  voltage!: number | null;

  @ApiPropertyOptional({ example: 120, nullable: true })
  cycleCount!: number | null;
}