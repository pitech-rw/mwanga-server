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
import type { Bike } from '../prisma/types.js';
import { BikesService } from './bikes.service.js';
import { CreateBikeDto } from './create-bike.dto.js';
import { UpdateBikeDto } from './update-bike.dto.js';
import type { Response } from 'express';
import { ApiPaginatedOkResponse } from '../pagination/api-paginated-ok-response.decorator.js';
import { PaginationQueryDto } from '../pagination/pagination.dto.js';
import { sendPage, toPageRequest } from '../pagination/pagination.js';

@ApiBearerAuth('JWT-auth')
@ApiTags('Bikes')
@Controller('bikes')
export class BikesController {
  constructor(private readonly bikesService: BikesService) {}

  private readCtx(user: AuthenticatedUser): ReadScopeContext {
    return { user, isAdminBypass: user.adminBypass };
  }

  @Get()
  @RequirePermissions(PERMISSIONS.bikes.read)
  @ApiOperation({ summary: 'List all bikes' })
  @ApiPaginatedOkResponse('All bikes')
  async findAll(
    @Query() query: PaginationQueryDto,
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Bike[]> {
    return sendPage(res, await this.bikesService.findAll(this.readCtx(user), toPageRequest(query)));
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.bikes.read)
  @ApiOperation({ summary: 'Get bike by ID' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Bike record' })
  @ApiNotFoundResponse({ description: 'Bike not found' })
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser): Promise<Bike> {
    return this.bikesService.findOne(id, this.readCtx(user));
  }

  /** Bikes normally enter through warehouse inventory (`POST /inventory/receive/bike`); direct create is an admin escape hatch. */
  @Post()
  @RequirePermissions(PERMISSIONS.system.admin)
  @ApiOperation({
    summary: 'Create a bike (admin only)',
    description: 'Admins only. Everyone else receives bikes via POST /inventory/receive/bike.',
  })
  @ApiCreatedResponse({ description: 'Created bike' })
  create(@Body() createBikeDto: CreateBikeDto): Promise<Bike> {
    return this.bikesService.create(createBikeDto);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.bikes.write)
  @ApiOperation({ summary: 'Update a bike' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Updated bike' })
  @ApiNotFoundResponse({ description: 'Bike not found' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateBikeDto: UpdateBikeDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Bike> {
    return this.bikesService.update(id, updateBikeDto, this.readCtx(user));
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.bikes.delete)
  @ApiOperation({ summary: 'Delete a bike' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Deleted bike' })
  @ApiNotFoundResponse({ description: 'Bike not found' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser): Promise<Bike> {
    return this.bikesService.remove(id, this.readCtx(user));
  }
}
