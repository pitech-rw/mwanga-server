import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class BatteryReadStationDto {
  @ApiProperty()
  id!: number;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;
}

export class BatteryReadRiderWalletDto {
  @ApiProperty()
  id!: number;

  @ApiProperty({ example: 150.25 })
  balance!: number;

  @ApiProperty({ example: 'KES' })
  currency!: string;
}

export class BatteryReadRiderDto {
  @ApiProperty()
  id!: number;

  @ApiProperty()
  username!: string;

  @ApiProperty({ nullable: true })
  firstName!: string | null;

  @ApiProperty({ nullable: true })
  lastName!: string | null;

  @ApiProperty({ description: 'Display name (first + last, else username)' })
  name!: string;

  @ApiProperty()
  type!: string;

  @ApiProperty({ nullable: true })
  email!: string | null;

  @ApiProperty({ nullable: true })
  phone!: string | null;

  @ApiProperty({ nullable: true })
  stationId!: number | null;

  @ApiProperty({ type: BatteryReadRiderWalletDto, nullable: true })
  riderWallet!: BatteryReadRiderWalletDto | null;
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

  @ApiPropertyOptional({
    type: BatteryReadRiderDto,
    nullable: true,
    description:
      'Rider on the mounted bike (`name`, `riderWallet.balance`). Set on **GET /batteries/serial/:serial**; otherwise `null`.',
  })
  rider!: BatteryReadRiderDto | null;
}