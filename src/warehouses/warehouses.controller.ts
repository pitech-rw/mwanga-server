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
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { PERMISSIONS } from '../auth/permission-catalog.js';
import { RequirePermissions } from '../auth/require-permissions.decorator.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { TransferInventoryDto } from '../inventory/transfer-inventory.dto.js';
import { CreateWarehouseDto } from './create-warehouse.dto.js';
import { UpdateWarehouseDto } from './update-warehouse.dto.js';
import { WarehousesService } from './warehouses.service.js';

@ApiBearerAuth('JWT-auth')
@ApiTags('Warehouses')
@Controller('warehouses')
export class WarehousesController {
  constructor(
    private readonly warehousesService: WarehousesService,
    private readonly inventoryService: InventoryService,
  ) {}

  private readCtx(user: AuthenticatedUser): ReadScopeContext {
    return { user, isAdminBypass: user.adminBypass };
  }

  @Get()
  @RequirePermissions(PERMISSIONS.warehouses.read)
  @ApiOperation({ summary: 'List warehouses' })
  @ApiOkResponse({ description: 'All warehouses' })
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.warehousesService.findAll(this.readCtx(user));
  }

  @Get('next-code')
  @RequirePermissions(PERMISSIONS.warehouses.read)
  @ApiOperation({ summary: 'Preview the next auto-assigned warehouse code' })
  previewNextCode(@CurrentUser() user: AuthenticatedUser) {
    return this.warehousesService.previewNextCode(this.readCtx(user));
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.warehouses.read)
  @ApiOperation({ summary: 'Get warehouse by ID' })
  @ApiParam({ name: 'id', type: Number })
  @ApiNotFoundResponse({ description: 'Not found' })
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser) {
    return this.warehousesService.findOne(id, this.readCtx(user));
  }

  @Get(':id/movements')
  @RequirePermissions(PERMISSIONS.warehouses.read, PERMISSIONS.inventory.read)
  @ApiOperation({ summary: 'Inventory movement history for a warehouse (newest first)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  listMovements(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    return this.inventoryService.listWarehouseMovements(id, this.readCtx(user), limit);
  }

  @Post(':id/transfer')
  @RequirePermissions(PERMISSIONS.warehouses.read, PERMISSIONS.inventory.write)
  @ApiOperation({ summary: 'Transfer in-stock items from this warehouse to another active one' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Transferred inventory items' })
  transfer(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: TransferInventoryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.inventoryService.transferItems(id, body, this.readCtx(user));
  }

  @Post()
  @RequirePermissions(PERMISSIONS.warehouses.write)
  @ApiOperation({ summary: 'Create a warehouse' })
  @ApiCreatedResponse({ description: 'Created warehouse' })
  create(@Body() body: CreateWarehouseDto, @CurrentUser() user: AuthenticatedUser) {
    return this.warehousesService.create(body, this.readCtx(user));
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.warehouses.write)
  @ApiOperation({ summary: 'Update a warehouse' })
  @ApiParam({ name: 'id', type: Number })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateWarehouseDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.warehousesService.update(id, body, this.readCtx(user));
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.warehouses.delete)
  @ApiOperation({ summary: 'Delete an empty warehouse' })
  @ApiParam({ name: 'id', type: Number })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser) {
    return this.warehousesService.remove(id, this.readCtx(user));
  }
}