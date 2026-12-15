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
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { PERMISSIONS, USER_TYPE_NAMES } from '../auth/permission-catalog.js';
import { RequirePermissions } from '../auth/require-permissions.decorator.js';
import type { SafeUser, UserType } from '../prisma/types.js';
import { CreateUserDto } from './create-user.dto.js';
import { ListUsersQueryDto } from './list-users-query.dto.js';
import { RegisterRiderDto } from './register-rider.dto.js';
import { UpdateUserDto } from './update-user.dto.js';
import { UsersService } from './users.service.js';
import type { Response } from 'express';
import { ApiPaginatedOkResponse } from '../pagination/api-paginated-ok-response.decorator.js';
import { sendPage, toPageRequest } from '../pagination/pagination.js';

@ApiBearerAuth('JWT-auth')
@ApiTags('Users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  private readCtx(user: AuthenticatedUser): ReadScopeContext {
    return { user, isAdminBypass: user.adminBypass };
  }

  @Get('riders')
  @RequirePermissions(PERMISSIONS.riders.read)
  @ApiOperation({ summary: 'List riders and fleet owners (directory)' })
  @ApiOkResponse({ description: 'Rider users and fleet Owner records for top-up lookup' })
  findRiders(@CurrentUser() user: AuthenticatedUser): Promise<Record<string, unknown>[]> {
    return this.usersService.findRidersForAgent(this.readCtx(user));
  }

  @Get('swappers')
  @RequirePermissions(PERMISSIONS.users.read)
  @ApiOperation({ summary: 'List swappers with their station and swap counts (back office)' })
  @ApiOkResponse({ description: 'Swapper users with assignedStation and swapStats' })
  findSwappers(@CurrentUser() user: AuthenticatedUser): Promise<Record<string, unknown>[]> {
    return this.usersService.findSwappers(this.readCtx(user));
  }

  @Post('riders')
  @RequirePermissions(PERMISSIONS.riders.write)
  @ApiOperation({ summary: 'Register a rider account: link its fleet owner and open its wallet' })
  @ApiCreatedResponse({ description: 'The registered rider user' })
  registerRider(@Body() dto: RegisterRiderDto): Promise<SafeUser> {
    return this.usersService.registerRider(dto);
  }

  @Get()
  @RequirePermissions(PERMISSIONS.users.read)
  @ApiOperation({
    summary: 'List users',
    description: [
      'Supports opt-in pagination (`limit`, `cursor`, `X-Next-Cursor` response header): see the README section "Pagination".',
      '',
      "**Fleet owners:** the list is the owner's own account plus their fleet's riders. Unpaged, the owner's account comes **first**. " +
        "Paged, every row, the owner's included, is in date order (newest first), so the owner's account is usually on the **last** page. " +
        "To show the owner at the top, load it from `GET /auth/me` and skip that `id` in the pages.",
    ].join('\n'),
  })
  @ApiQuery({
    name: 'type',
    required: false,
    enum: USER_TYPE_NAMES,
    description: 'Filter by user type (e.g. rider)',
  })
  @ApiQuery({
    name: 'activeOnly',
    required: false,
    type: Boolean,
    description: 'When true, omit deactivated accounts (for assignment pickers)',
  })
  @ApiQuery({
    name: 'registered',
    required: false,
    type: Boolean,
    description: 'Riders only: true = registered (has wallet), false = awaiting registration',
  })
  @ApiPaginatedOkResponse('Users matching the filter, or all users when type is omitted')
  async findAll(
    @Query() query: ListUsersQueryDto,
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SafeUser[]> {
    const page = await this.usersService.findAll(
      this.readCtx(user),
      {
        type: query.type !== undefined ? (query.type as UserType) : undefined,
        activeOnly: query.activeOnly === true,
        registered: query.registered,
      },
      toPageRequest(query),
    );
    return sendPage(res, page);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.users.read)
  @ApiOperation({ summary: 'Get user by ID' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'User record' })
  @ApiNotFoundResponse({ description: 'User not found' })
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser): Promise<SafeUser> {
    return this.usersService.findOne(id, this.readCtx(user));
  }

  @Post()
  @RequirePermissions(PERMISSIONS.users.write)
  @ApiOperation({ summary: 'Create a user' })
  @ApiCreatedResponse({ description: 'Created user' })
  create(
    @Body() createUserDto: CreateUserDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<SafeUser> {
    return this.usersService.create(createUserDto, this.readCtx(user));
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.users.write)
  @ApiOperation({ summary: 'Update a user' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Updated user' })
  @ApiNotFoundResponse({ description: 'User not found' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateUserDto: UpdateUserDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<SafeUser> {
    return this.usersService.update(id, updateUserDto, this.readCtx(user));
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.users.delete)
  @ApiOperation({ summary: 'Deactivate a user (soft delete)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Deactivated user; login disabled' })
  @ApiNotFoundResponse({ description: 'User not found' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser): Promise<SafeUser> {
    return this.usersService.remove(id, this.readCtx(user));
  }
}
