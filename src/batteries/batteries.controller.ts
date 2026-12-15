import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { PERMISSIONS } from '../auth/permission-catalog.js';
import { RequirePermissions } from '../auth/require-permissions.decorator.js';
import { BatteryReadDto } from './battery-api.dto.js';
import type { BatteryReadView } from './battery-read-view.js';
import { BatteriesService } from './batteries.service.js';
import { CreateBatteryDto } from './create-battery.dto.js';
import { UpdateBatteryDto } from './update-battery.dto.js';
import type { Response } from 'express';
import { ApiPaginatedOkResponse } from '../pagination/api-paginated-ok-response.decorator.js';
import { PaginationQueryDto } from '../pagination/pagination.dto.js';
import { sendPage, toPageRequest } from '../pagination/pagination.js';

@ApiBearerAuth('JWT-auth')
@ApiTags('Batteries')
@Controller('batteries')
export class BatteriesController {
  constructor(private readonly batteriesService: BatteriesService) {}

  private readCtx(user: AuthenticatedUser): ReadScopeContext {
    return { user, isAdminBypass: user.adminBypass };
  }

  @Get()
  @RequirePermissions(PERMISSIONS.batteries.read)
  @ApiOperation({ summary: 'List all batteries' })
  @ApiPaginatedOkResponse('All batteries')
  async findAll(
    @Query() query: PaginationQueryDto,
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    return sendPage(res, await this.batteriesService.findAll(this.readCtx(user), toPageRequest(query)));
  }

  @Get('serial/:serial')
  @RequirePermissions(PERMISSIONS.batteries.read)
  @ApiOperation({
    operationId: 'batteriesGetBySerial',
    summary: 'Get battery by serial number',
    description:
      'Resolves a unique `serialNumber` (URL-encode special characters). Use before **POST /swaps/assign** to confirm the **incoming** pack on the bike (`incomingBatterySerialNumber`). Outgoing shelf packs come from **GET /stations/:id/available-batteries**. Swappers see shelf inventory at their station, packs **in_use**, or mounted packs on readable bikes.',
  })
  @ApiParam({ name: 'serial', type: String, description: 'Battery serial (unique); encode special characters' })
  @ApiOkResponse({
    description: 'Battery record; includes mounted-bike `rider` (name + wallet balance) when applicable',
    type: BatteryReadDto,
  })
  @ApiNotFoundResponse({ description: 'Battery not found or not visible to this caller' })
  findOneBySerial(
    @Param('serial') serial: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<BatteryReadView> {
    return this.batteriesService.findOneBySerial(serial, this.readCtx(user));
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.batteries.read)
  @ApiOperation({ summary: 'Get battery by ID' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Battery record (no nested user/owner wallets)', type: BatteryReadDto })
  @ApiNotFoundResponse({ description: 'Battery not found' })
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<BatteryReadView> {
    return this.batteriesService.findOne(id, this.readCtx(user));
  }

  /** Batteries normally enter through warehouse inventory (`POST /inventory/receive/battery`); direct create is an admin escape hatch. */
  @Post()
  @RequirePermissions(PERMISSIONS.system.admin)
  @ApiOperation({
    summary: 'Create a battery (admin only)',
    description: 'Admins only. Everyone else receives batteries via POST /inventory/receive/battery.',
  })
  @ApiCreatedResponse({ description: 'Created battery' })
  create(@Body() createBatteryDto: CreateBatteryDto): Promise<BatteryReadView> {
    return this.batteriesService.create(createBatteryDto);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.batteries.write)
  @ApiOperation({ summary: 'Update a battery' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Updated battery' })
  @ApiNotFoundResponse({ description: 'Battery not found' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateBatteryDto: UpdateBatteryDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<BatteryReadView> {
    return this.batteriesService.update(id, updateBatteryDto, this.readCtx(user));
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.batteries.delete)
  @ApiOperation({ summary: 'Delete a battery' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Deleted battery' })
  @ApiNotFoundResponse({ description: 'Battery not found' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser): Promise<BatteryReadView> {
    return this.batteriesService.remove(id, this.readCtx(user));
  }
}
