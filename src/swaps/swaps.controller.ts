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
import type { SwapTransaction } from '../prisma/types.js';
import { AssignBatteryDto } from './assign-battery.dto.js';
import { AssignmentService } from './assignment.service.js';
import { CompleteSwapDto } from './complete-swap.dto.js';
import { CreateSwapDto } from './create-swap.dto.js';
import { UpdateSwapDto } from './update-swap.dto.js';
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
    summary: 'Start a swap by assigning a battery at a station',
    description:
      'Pick an outgoing pack from **`GET /stations/:id/available-batteries`**, confirm the return with **`GET /batteries/serial/:serial`**, then assign with **`incomingBatterySerialNumber`** and **`outgoingBatterySerialNumber`**. Returns **`assignment.feeQuote`** (SOC-based fee from **`SWAP_FULL_BATTERY_FEE`**). Upload **`POST /swaps/:id/battery-percentage`** before **`complete/*`**; rider wallet is charged on **`completed`**.',
  })
  @ApiCreatedResponse({ description: 'Swap started with battery assignment' })
  @ApiBadRequestResponse({ description: 'Validation or business rule failure' })
  @ApiBody({ type: AssignBatteryDto })
  assignBattery(@Body() assignBatteryDto: AssignBatteryDto) {
    return this.assignmentService.assignBattery(assignBatteryDto);
  }

  @Post(':id/battery-percentage')
  @RequirePermissions(PERMISSIONS.swaps.operate)
  @UseInterceptors(swapPhotoUploadInterceptor)
  @ApiOperation({
    summary: 'Upload battery percentage verification photo for a swap',
    description:
      'Required after assign and before **`collected`**, **`installed`**, or **`completed`**. Multipart field name: `file`.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiParam({ name: 'id', type: Number, description: 'Swap transaction ID' })
  @ApiOkResponse({ description: 'Swap with updated verification photo URL' })
  @ApiNotFoundResponse({ description: 'Swap not found' })
  @ApiBadRequestResponse({ description: 'Missing file, invalid swap state, or validation error' })
  uploadBatteryPercentagePhoto(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.assignmentService.uploadBatteryPercentagePhoto(id, file);
  }

  @Post(':id/complete/:action')
  @RequirePermissions(PERMISSIONS.swaps.operate)
  @ApiOperation({
    summary: 'Advance or finalize a swap workflow step',
    description:
      'Updates swap status for the given action (e.g. collected, installed, completed, failed, cancelled). `collected`, `installed`, and `completed` require **`POST /swaps/:id/battery-percentage`** first.',
  })
  @ApiParam({ name: 'id', type: Number, description: 'Swap transaction ID' })
  @ApiParam({
    name: 'action',
    enum: swapCompleteActions,
    description: 'Workflow step to record',
  })
  @ApiOkResponse({ description: 'Updated swap transaction' })
  @ApiNotFoundResponse({ description: 'Swap not found' })
  @ApiBadRequestResponse({ description: 'Invalid action or state transition' })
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
  findAll(@CurrentUser() user: AuthenticatedUser): Promise<SwapTransaction[]> {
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
  ): Promise<SwapTransaction> {
    return this.swapsService.findOne(id, this.readCtx(user));
  }

  @Post()
  @RequirePermissions(PERMISSIONS.swaps.write)
  @ApiOperation({ summary: 'Create a swap transaction (manual / admin)' })
  @ApiCreatedResponse({ description: 'Created swap' })
  create(@Body() createSwapDto: CreateSwapDto): Promise<SwapTransaction> {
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
  ): Promise<SwapTransaction> {
    return this.swapsService.update(id, updateSwapDto, this.readCtx(user));
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.swaps.delete)
  @ApiOperation({ summary: 'Delete a swap transaction' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Deleted swap' })
  @ApiNotFoundResponse({ description: 'Swap not found' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser): Promise<SwapTransaction> {
    return this.swapsService.remove(id, this.readCtx(user));
  }
}
