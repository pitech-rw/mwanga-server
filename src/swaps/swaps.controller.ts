import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import {
  ApiBearerAuth,
  ApiBadRequestResponse,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import type { ReadScopeContext } from '../auth/read-scope.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { PERMISSIONS } from '../auth/permission-catalog.js';
import { RequirePermissions } from '../auth/require-permissions.decorator.js';
import type { SwapReadView } from './swap-read-view.js';
import type { SwapOperateView } from './swap-operate-view.js';
import { AssignBatteryDto } from './assign-battery.dto.js';
import { AssignmentService } from './assignment.service.js';
import { NfcTapDto } from './nfc-tap.dto.js';
import { SwapStartService, type NfcTapView } from './swap-start.service.js';
import { CompleteSwapDto } from './complete-swap.dto.js';
import { CreateSwapDto } from './create-swap.dto.js';
import { UpdateSwapDto } from './update-swap.dto.js';
import {
  AssignBatteryResponseDto,
  NfcTapResponseDto,
  SwapBatteryPercentageResponseDto,
  SwapBatteryPercentageUploadDto,
} from './swap-api.dto.js';
import { SwapsService } from './swaps.service.js';
import { SWAP_COMPLETE_ACTIONS, type SwapCompleteAction } from './swap-state-machine.js';
import { RefundSwapDto } from './refund-swap.dto.js';
import type { Response } from 'express';
import { ApiPaginatedOkResponse } from '../pagination/api-paginated-ok-response.decorator.js';
import { PaginationQueryDto } from '../pagination/pagination.dto.js';
import { sendPage, toPageRequest } from '../pagination/pagination.js';

const swapCompleteActions = SWAP_COMPLETE_ACTIONS;

const swapPhotoUploadInterceptor = FileInterceptor('file', {
  storage: memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

@ApiBearerAuth('JWT-auth')
@ApiTags('Swaps')
@Controller('swaps')
export class SwapsController {
  constructor(
    private readonly swapsService: SwapsService,
    private readonly assignmentService: AssignmentService,
    private readonly swapStartService: SwapStartService,
  ) {}

  private readCtx(user: AuthenticatedUser): ReadScopeContext {
    return { user, isAdminBypass: user.adminBypass };
  }

  @Post('nfc-tap')
  @HttpCode(200)
  @RequirePermissions(PERMISSIONS.swaps.operate)
  @ApiOperation({
    operationId: 'swapsNfcTap',
    summary: 'Start the swap flow from a tapped NFC card',
    description: [
      "Step 1 of the operator workflow. Send the token read from the rider's NFC card.",
      '',
      'Resolves card → rider → bike → mounted pack and returns the same payload as **GET /batteries/serial/:serial** (battery, `station`, `bike`, `rider` with `riderWallet`) plus the tapped `card`.',
      'Use `rider.id`, `bike.id`, `serialNumber` and `card.id` in **POST /swaps/assign**.',
      '',
      'The card must be active, not expired, and assigned to an active rider (or linked owner) whose bike has a mounted pack.',
    ].join('\n'),
  })
  @ApiOkResponse({ description: "Pack on the rider's bike, with rider, bike and tapped card", type: NfcTapResponseDto })
  @ApiBadRequestResponse({
    description:
      'Business rule failure (`swaps.cardInactive`, `swaps.cardExpired`, `swaps.cardUnassigned`, `swaps.riderNoBike`, `swaps.bikeNoMountedPack`, `swaps.accountInactive`, `swaps.cannotOperateSwap`)',
  })
  @ApiNotFoundResponse({ description: 'No NFC card with this token' })
  @ApiBody({ type: NfcTapDto })
  nfcTap(@Body() nfcTapDto: NfcTapDto, @CurrentUser() user: AuthenticatedUser): Promise<NfcTapView> {
    return this.swapStartService.lookupByNfcToken(nfcTapDto.nfcToken, user);
  }

  @Post('assign')
  @RequirePermissions(PERMISSIONS.swaps.operate)
  @ApiOperation({
    operationId: 'swapsAssignBattery',
    summary: 'Start a swap by assigning a battery at a station',
    description: [
      'Operator workflow:',
      '1. `POST /swaps/nfc-tap` with the tapped card token (or `GET /batteries/serial/:serial`) — rider, bike, incoming pack and card.',
      '2. `GET /stations/:stationId/available-batteries` — pick outgoing serial.',
      '3. This endpoint — body includes operator-read `incomingSoc` (not BMS); returns provisional `assignment.feeQuote` (`fee` 0 until photo). Incoming must be ≤ `SWAP_MAX_INCOMING_SOC` (default 20).',
      '4. Physical install, then `POST /swaps/:id/battery-percentage` with photo and operator-read `outgoingSoc`.',
      '5. `POST /swaps/:id/complete/completed` (fee debited from the payer wallet — rider, or fleet wallet for owner accounts) — or `failed` / `cancelled`.',
      '',
      "The signed-in swapper is always the operator and must be assigned to `stationId`. `cardId` is the tapped card and must be the rider's active card. The rider wallet must cover the worst-case fee (outgoing pack at 100%) at assign time.",
      '',
      'Fee is `max(0, outgoingValue − incomingValue)` using `SWAP_FULL_BATTERY_FEE`. Client must not send `fee`.',
      '',
      '**Retries:** send an `idempotencyKey` (e.g. a UUID per assign attempt) and reuse it when retrying after a timeout: the original swap is returned instead of `swaps.swapAlreadyInProgress`. Reusing a key with a different rider, bike, station, card, pack or `incomingSoc` returns `409`.',
    ].join('\n'),
  })
  @ApiCreatedResponse({
    description: 'Swap started; `assignment.feeQuote` is provisional until photo upload',
    type: AssignBatteryResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'Validation or business rule failure (e.g. incoming SOC too high, serial mismatch, `swaps.cardUserMismatch`, `swaps.cardInactive`, `swaps.cardExpired`, `swaps.batteryNotAvailableAtStation`, `swaps.riderWalletMissing`, `swaps.swapFullBatteryFeeUnset`)',
  })
  @ApiBody({ type: AssignBatteryDto })
  assignBattery(@Body() assignBatteryDto: AssignBatteryDto, @CurrentUser() user: AuthenticatedUser) {
    return this.assignmentService.assignBattery(assignBatteryDto, user);
  }

  @Post(':id/battery-percentage')
  @RequirePermissions(PERMISSIONS.swaps.operate)
  @UseInterceptors(swapPhotoUploadInterceptor)
  @ApiOperation({
    operationId: 'swapsUploadBatteryPercentagePhoto',
    summary: 'Upload battery percentage verification photo for a swap',
    description:
      'Required after assign and before **`completed`**. Multipart: `file` (image) and **`outgoingSoc`** (0–100, operator-read on installed pack / display). Finalizes `swap.fee` and `feeQuote` from the rate and incoming SOC frozen at assign. Allowed while swap status is **`assigned`**; once finalized only an admin may redo it (`swaps.feeLocked`). A non-admin resend with the same `outgoingSoc` is treated as a retry: the stored result is returned and the new file is discarded. Stores `batteryPercentagePhotoUrl` under `swap-verification-photos`.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: SwapBatteryPercentageUploadDto })
  @ApiParam({ name: 'id', type: Number, description: 'Swap transaction ID' })
  @ApiOkResponse({
    description: 'Photo stored; `swap.fee` and `feeQuote` finalized',
    type: SwapBatteryPercentageResponseDto,
  })
  @ApiNotFoundResponse({ description: 'Swap not found' })
  @ApiBadRequestResponse({
    description:
      'Missing file or `outgoingSoc`, invalid SOC, wrong status (`swaps.swapPhotoInvalidState`), `swaps.outgoingSocRequired`, etc.',
  })
  uploadBatteryPercentagePhoto(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File,
    @Body('outgoingSoc') outgoingSoc: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.assignmentService.uploadBatteryPercentagePhoto(id, file, outgoingSoc, user);
  }

  @Post(':id/complete/:action')
  @RequirePermissions(PERMISSIONS.swaps.operate)
  @ApiOperation({
    operationId: 'swapsCompleteStep',
    summary: 'Advance or finalize a swap workflow step',
    description: [
      'Lifecycle: `assigned` → `completed`, or `assigned` → `failed` / `cancelled`. Any other transition is rejected (`swaps.invalidTransition`).',
      '`completed` requires the photo upload **and** finalized fee (`swaps.feeQuoteNotFinalized` if the photo step was skipped).',
      'On **`completed`** the fee is captured exactly once from the payer wallet (skipped when fee is 0); the ledger transaction id is stored in `paymentReference`.',
      '`failed` and `cancelled` do not require a photo, do not capture payment and return the reserved pack to the shelf.',
      'Idempotent: repeating the action a swap is already in (e.g. a retried `completed`) returns the swap unchanged; the fee is never captured twice.',
    ].join('\n'),
  })
  @ApiParam({ name: 'id', type: Number, description: 'Swap transaction ID' })
  @ApiParam({
    name: 'action',
    enum: swapCompleteActions,
    description: 'Workflow step to record',
  })
  @ApiOkResponse({ description: 'Updated swap transaction' })
  @ApiNotFoundResponse({ description: 'Swap not found' })
  @ApiBadRequestResponse({
    description:
      'Invalid action (`swaps.invalidAction`), invalid transition (`swaps.invalidTransition`), missing photo (`swaps.verificationPhotoRequired`), fee not finalized (`swaps.feeQuoteNotFinalized`), insufficient wallet balance on `completed`, etc.',
  })
  @ApiBody({ type: CompleteSwapDto, required: false })
  completeSwap(
    @Param('id', ParseIntPipe) id: number,
    @Param('action') action: SwapCompleteAction,
    @Body() body: CompleteSwapDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.assignmentService.completeSwap(id, action, body ?? {}, user);
  }

  @Post(':id/refund')
  @RequirePermissions(PERMISSIONS.swaps.override)
  @ApiOperation({
    operationId: 'swapsRefund',
    summary: 'Refund a completed swap fee to the payer wallet',
    description:
      'Posts a reversing ledger transaction (`swap_refund`) for the full captured fee and marks the swap `reversed`. Battery custody is not changed.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: RefundSwapDto, required: false })
  @ApiOkResponse({ description: 'Reversed swap' })
  @ApiBadRequestResponse({ description: '`swaps.notRefundable` unless completed with a captured, non-zero fee' })
  refund(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: RefundSwapDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.assignmentService.refundSwap(id, user, body?.reason);
  }

  @Get()
  @RequirePermissions(PERMISSIONS.swaps.read)
  @ApiOperation({ summary: 'List all swap transactions' })
  @ApiPaginatedOkResponse('All swaps')
  async findAll(
    @Query() query: PaginationQueryDto,
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SwapReadView[]> {
    return sendPage(res, await this.swapsService.findAll(this.readCtx(user), toPageRequest(query)));
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.swaps.read)
  @ApiOperation({ summary: 'Get swap transaction by ID' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Swap record' })
  @ApiNotFoundResponse({ description: 'Swap not found' })
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<SwapReadView> {
    return this.swapsService.findOne(id, this.readCtx(user));
  }

  @Post()
  @RequirePermissions(PERMISSIONS.swaps.write)
  @ApiOperation({ summary: 'Create a swap transaction (manual / admin)' })
  @ApiCreatedResponse({ description: 'Created swap' })
  create(@Body() createSwapDto: CreateSwapDto): Promise<SwapReadView> {
    return this.swapsService.create(createSwapDto);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.swaps.write)
  @ApiOperation({ summary: 'Update a swap transaction' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Updated swap' })
  @ApiNotFoundResponse({ description: 'Swap not found' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateSwapDto: UpdateSwapDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<SwapReadView> {
    return this.swapsService.update(id, updateSwapDto, this.readCtx(user));
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.swaps.delete)
  @ApiOperation({
    summary: 'Cancel an open swap',
    description: 'Swaps are never hard-deleted (ledger / audit trail). This cancels an `initiated` or `assigned` swap.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Cancelled swap' })
  @ApiNotFoundResponse({ description: 'Swap not found' })
  async remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser): Promise<SwapOperateView> {
    await this.swapsService.findOne(id, this.readCtx(user));
    // `swaps:delete` already authorizes this; back-office roles are not station-scoped.
    return this.assignmentService.completeSwap(id, 'cancelled', {}, user, { skipStationScope: true });
  }
}
