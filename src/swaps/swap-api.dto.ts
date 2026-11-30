import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** SOC-based fee quote at assign time (see env `SWAP_FULL_BATTERY_FEE`). Charged on **complete/completed** from rider wallet. */
export class SwapFeeQuoteDto {
  @ApiProperty({ description: 'Price of a 100% SOC pack from server config', example: 100 })
  fullBatteryFee!: number;

  @ApiProperty({ description: 'Returned pack SOC % (must be ≤ `SWAP_MAX_INCOMING_SOC`, default 20)', example: 15 })
  incomingSoc!: number;

  @ApiProperty({ description: 'Issued shelf pack SOC %', example: 80 })
  outgoingSoc!: number;

  @ApiProperty({ example: 15 })
  incomingValue!: number;

  @ApiProperty({ example: 80 })
  outgoingValue!: number;

  @ApiProperty({ description: 'max(0, outgoingValue − incomingValue); stored on swap.fee', example: 65 })
  fee!: number;

  @ApiProperty({ example: 'USD' })
  currency!: string;
}

export class AssignBatteryAssignmentDto {
  @ApiProperty()
  swapId!: number;

  @ApiProperty()
  userId!: number;

  @ApiProperty()
  bikeId!: number;

  @ApiProperty()
  stationId!: number;

  @ApiProperty()
  batteryId!: number;

  @ApiProperty()
  serialNumber!: string;

  @ApiProperty({ enum: ['assigned'], example: 'assigned' })
  status!: string;

  @ApiProperty()
  soc!: number;

  @ApiPropertyOptional({ nullable: true })
  soh!: number | null;

  @ApiProperty()
  stationCode!: string;

  @ApiProperty()
  cardId!: number;

  @ApiProperty({ type: SwapFeeQuoteDto })
  feeQuote!: SwapFeeQuoteDto;
}

/** Swap row included in assign response (relations populated). */
export class SwapTransactionAssignViewDto {
  @ApiProperty()
  id!: number;

  @ApiProperty({ enum: ['assigned'], example: 'assigned' })
  status!: string;

  @ApiProperty({ enum: ['pending'], example: 'pending' })
  paymentStatus!: string;

  @ApiProperty({ description: 'Quoted fee; captured from rider wallet on complete/completed', example: 65 })
  fee!: number;

  @ApiProperty({
    description: 'Empty until **POST /swaps/:id/battery-percentage**',
    example: '',
  })
  batteryPercentagePhotoUrl!: string;

  @ApiProperty({ description: 'Rider wallet balance before fee capture', example: 200 })
  walletBalanceAfter!: number;

  @ApiProperty()
  userId!: number;

  @ApiProperty()
  bikeId!: number;

  @ApiProperty()
  stationId!: number;

  @ApiPropertyOptional({ nullable: true })
  oldBatteryId!: number | null;

  @ApiPropertyOptional({ nullable: true })
  newBatteryId!: number | null;
}

export class AssignBatteryResponseDto {
  @ApiProperty({ type: AssignBatteryAssignmentDto })
  assignment!: AssignBatteryAssignmentDto;

  @ApiProperty({
    type: SwapTransactionAssignViewDto,
    description: 'Full swap entity with user, bike, station, batteries, and readings relations',
  })
  swap!: SwapTransactionAssignViewDto;
}