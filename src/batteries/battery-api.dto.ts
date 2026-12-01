import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class BatteryReadStationDto {
  @ApiProperty()
  id!: number;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;
}

export class BatteryReadBikeDto {
  @ApiProperty()
  id!: number;

  @ApiProperty()
  plateNumber!: string;

  @ApiProperty()
  serialNumber!: string;

  @ApiProperty()
  model!: string;

  @ApiPropertyOptional({ nullable: true })
  userId!: number | null;

  @ApiPropertyOptional({ nullable: true })
  ownerId!: number | null;
}

export class BatteryReadDto {
  @ApiProperty()
  id!: number;

  @ApiProperty()
  serialNumber!: string;

  @ApiPropertyOptional({ nullable: true })
  manufacturer!: string | null;

  @ApiPropertyOptional({ nullable: true })
  oem!: string | null;

  @ApiPropertyOptional({ nullable: true })
  model!: string | null;

  @ApiPropertyOptional({ nullable: true })
  capacity!: number | null;

  @ApiProperty()
  batteryType!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  soc!: number;

  @ApiProperty()
  soh!: number;

  @ApiProperty()
  cycleCount!: number;

  @ApiPropertyOptional({ nullable: true })
  voltage!: number | null;

  @ApiPropertyOptional({ nullable: true })
  stationId!: number | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;

  @ApiPropertyOptional({ type: BatteryReadStationDto, nullable: true })
  station!: BatteryReadStationDto | null;

  @ApiPropertyOptional({
    type: BatteryReadBikeDto,
    nullable: true,
    description: 'Bike this pack is mounted on, when `status` is `in_use`',
  })
  bike!: BatteryReadBikeDto | null;
}