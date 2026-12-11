import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BatteryReadDto } from '../batteries/battery-api.dto.js';

/**
 * SOC-based fee quote (env `SWAP_FULL_BATTERY_FEE`). Operator-entered SOC — not BMS.
 * Provisional at assign (`fee` 0, `feeFinalized` false); finalized after photo upload with `outgoingSoc`.
 * Charged on **complete/completed** from rider wallet.
 */
export class SwapFeeQuoteDto {
  @ApiProperty({ description: 'Price of a 100% SOC pack from server config', example: 100 })
  fullBatteryFee!: number;

  @ApiProperty({
    description: 'Incoming SOC % from assign body (operator read; must be ≤ `SWAP_MAX_INCOMING_SOC`, default 20)',
    example: 15,
  })
  incomingSoc!: number;

  @ApiPropertyOptional({
    description: 'Set on **POST /swaps/:id/battery-percentage** (operator read)',
    example: 80,
  })
  outgoingSoc?: number;

  @ApiProperty({ example: 15 })
  incomingValue!: number;

  @ApiPropertyOptional({ example: 80 })
  outgoingValue?: number;

  @ApiProperty({
    description:
      '0 at assign until photo upload; then max(0, outgoingValue − incomingValue) stored on swap.fee',
    example: 65,
  })
  fee!: number;

  @ApiPropertyOptional({
    description: '`false` after assign; `true` after **POST /swaps/:id/battery-percentage**',
    example: false,
  })
  feeFinalized?: boolean;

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

  @ApiProperty({
    description: 'Inventory SOC on assigned outgoing pack (informational; fee uses operator `outgoingSoc` at photo upload)',
    example: 85,
  })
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

  @ApiProperty({
    description: '`0` after assign until photo upload finalizes fee; captured from rider wallet on **complete/completed**',
    example: 0,
  })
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
    description: 'Swap row fields needed for the operate workflow (no nested relations)',
  })
  swap!: SwapTransactionAssignViewDto;
}

/** Multipart body for **POST /swaps/:id/battery-percentage**. */
export class SwapBatteryPercentageUploadDto {
  @ApiProperty({
    type: 'string',
    format: 'binary',
    description: 'Verification image (battery % display on bike after install)',
  })
  file!: unknown;

  @ApiProperty({
    description:
      'Operator-read SOC % on the outgoing pack (from display in the photo). Finalizes `swap.fee` with incoming SOC from assign.',
    example: 78,
    minimum: 0,
    maximum: 100,
  })
  outgoingSoc!: number;
}

export class SwapBatteryPercentageResponseDto {
  @ApiProperty({
    type: SwapTransactionAssignViewDto,
    description:
      'Operate swap row only (`batteryPercentagePhotoUrl`, finalized `fee`, IDs) — no nested user/bike/station relations',
  })
  swap!: SwapTransactionAssignViewDto;

  @ApiProperty({
    type: SwapFeeQuoteDto,
    description: 'Final fee quote (`feeFinalized` true)',
  })
  feeQuote!: SwapFeeQuoteDto;
}

export class NfcTapCardDto {
  @ApiProperty()
  id!: number;

  @ApiProperty()
  serialNumber!: string;

  @ApiProperty()
  type!: string;

  @ApiProperty({ enum: ['active', 'blocked'], example: 'active' })
  status!: string;

  @ApiProperty({ nullable: true, description: 'Card stops working for swaps at this time; `null` = never expires' })
  expiresAt!: Date | null;
}

/** **POST /swaps/nfc-tap**: same shape as **GET /batteries/serial/:serial** for the pack on the rider's bike, plus the tapped card. */
export class NfcTapResponseDto extends BatteryReadDto {
  @ApiProperty({ type: NfcTapCardDto, description: 'Tapped card; send `card.id` as `cardId` to **POST /swaps/assign**' })
  card!: NfcTapCardDto;
}