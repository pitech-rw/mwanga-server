import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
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
import { CompleteSwapDto } from './complete-swap.dto.js';
import { CreateSwapDto } from './create-swap.dto.js';
import { UpdateSwapDto } from './update-swap.dto.js';
import {
  AssignBatteryResponseDto,
  SwapBatteryPercentageResponseDto,
  SwapBatteryPercentageUploadDto,
} from './swap-api.dto.js';
import { SwapsService } from './swaps.service.js';

const swapCompleteActions = [
  'collected',
  'installed',
  'completed',
  'failed',
  'cancelled',
] as const;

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
  ) {}

  private readCtx(user: AuthenticatedUser): ReadScopeContext {
    return { user, isAdminBypass: user.adminBypass };
  }

  @Post('assign')
  @RequirePermissions(PERMISSIONS.swaps.operate)
  @ApiOperation({
    operationId: 'swapsAssignBattery',
    summary: 'Start a swap by assigning a battery at a station',
    description: [
      'Operator workflow:',
      '1. `GET /batteries/serial/:serial` — incoming pack on bike.',
      '2. `GET /stations/:stationId/available-batteries` — pick outgoing serial.',
      '3. This endpoint — body includes operator-read `incomingSoc` (not BMS); returns provisional `assignment.feeQuote` (`fee` 0 until photo). Incoming must be ≤ `SWAP_MAX_INCOMING_SOC` (default 20).',
      '4. Physical install, then `POST /swaps/:id/battery-percentage` with photo and operator-read `outgoingSoc`.',
      '5. `POST /swaps/:id/complete/collected` → `installed` → `completed` (fee debited from **rider wallet** on `completed`).',
      '',
      'Fee is `max(0, outgoingValue − incomingValue)` using `SWAP_FULL_BATTERY_FEE`. Client must not send `fee`.',
    ].join('\n'),
  })
  @ApiCreatedResponse({
    description: 'Swap started; `assignment.feeQuote` is provisional until photo upload',
    type: AssignBatteryResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'Validation or business rule failure (e.g. incoming SOC too high, serial mismatch, `swaps.batteryNotAvailableAtStation`, `swaps.riderWalletMissing`, `swaps.swapFullBatteryFeeUnset`)',
  })
  @ApiBody({ type: AssignBatteryDto })
  assignBattery(@Body() assignBatteryDto: AssignBatteryDto) {
    return this.assignmentService.assignBattery(assignBatteryDto);
  }

  @Post(':id/battery-percentage')
  @RequirePermissions(PERMISSIONS.swaps.operate)
  @UseInterceptors(swapPhotoUploadInterceptor)
  @ApiOperation({
    operationId: 'swapsUploadBatteryPercentagePhoto',
    summary: 'Upload battery percentage verification photo for a swap',
    description:
      'Required after assign and before **`collected`**, **`installed`**, or **`completed`**. Multipart: `file` (image) and **`outgoingSoc`** (0–100, operator-read on installed pack / display). Finalizes `swap.fee` and `feeQuote`. Allowed while swap status is **`assigned`**. Stores `batteryPercentagePhotoUrl` under `swap-verification-photos`.',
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
  ) {
    return this.assignmentService.uploadBatteryPercentagePhoto(id, file, outgoingSoc);
  }

  @Post(':id/complete/:action')
  @RequirePermissions(PERMISSIONS.swaps.operate)
  @ApiOperation({
    operationId: 'swapsCompleteStep',
    summary: 'Advance or finalize a swap workflow step',
    description: [
      'Typical success path: `collected` → `installed` → `completed`.',
      '`collected`, `installed`, and `completed` require photo upload **and** finalized fee (`swaps.feeQuoteNotFinalized` if photo step skipped).',
      'On **`completed`**, if `paymentStatus` is still `pending`, the quoted `fee` is captured from the **rider personal wallet** (skipped when fee is 0).',
      '`failed` and `cancelled` do not require a photo and do not capture payment.',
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
      'Invalid action, missing photo (`swaps.verificationPhotoRequired`), fee not finalized (`swaps.feeQuoteNotFinalized`), insufficient rider balance on `completed`, etc.',
  })
  @ApiBody({ type: CompleteSwapDto, required: false })
  completeSwap(
    @Param('id', ParseIntPipe) id: number,
    @Param('action') action: (typeof swapCompleteActions)[number],
    @Body() body: CompleteSwapDto,
  ) {
    return this.assignmentService.completeSwap(id, action, body);
  }

  @Get()
  @RequirePermissions(PERMISSIONS.swaps.read)
  @ApiOperation({ summary: 'List all swap transactions' })
  @ApiOkResponse({ description: 'All swaps' })
  findAll(@CurrentUser() user: AuthenticatedUser): Promise<SwapReadView[]> {
    return this.swapsService.findAll(this.readCtx(user));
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
  @ApiOperation({ summary: 'Delete a swap transaction' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Deleted swap' })
  @ApiNotFoundResponse({ description: 'Swap not found' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser): Promise<SwapOperateView> {
    return this.swapsService.remove(id, this.readCtx(user));
  }
}
