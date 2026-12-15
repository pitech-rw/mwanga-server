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
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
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
import type { NfcCard } from '../prisma/types.js';
import type { CardReadView } from './card-read-view.js';
import { CardsService } from './cards.service.js';
import { CreateCardDto } from './create-card.dto.js';
import { UpdateCardDto } from './update-card.dto.js';
import type { Response } from 'express';
import { ApiPaginatedOkResponse } from '../pagination/api-paginated-ok-response.decorator.js';
import { PaginationQueryDto } from '../pagination/pagination.dto.js';
import { sendPage, toPageRequest } from '../pagination/pagination.js';

@ApiBearerAuth('JWT-auth')
@ApiTags('Cards')
@Controller('cards')
export class CardsController {
  constructor(private readonly cardsService: CardsService) {}

  private readCtx(user: AuthenticatedUser): ReadScopeContext {
    return { user, isAdminBypass: user.adminBypass };
  }

  @Get()
  @RequirePermissions(PERMISSIONS.cards.read)
  @ApiOperation({ summary: 'List all NFC cards' })
  @ApiPaginatedOkResponse('All cards')
  async findAll(
    @Query() query: PaginationQueryDto,
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<NfcCard[]> {
    return sendPage(res, await this.cardsService.findAll(this.readCtx(user), toPageRequest(query)));
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.cards.read)
  @ApiOperation({ summary: 'Get NFC card by ID' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Card record' })
  @ApiNotFoundResponse({ description: 'Card not found' })
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser): Promise<NfcCard> {
    return this.cardsService.findOne(id, this.readCtx(user));
  }

  @Post()
  @RequirePermissions(PERMISSIONS.cards.write)
  @ApiOperation({ summary: 'Register an NFC card' })
  @ApiCreatedResponse({ description: 'Created card' })
  create(@Body() createCardDto: CreateCardDto): Promise<NfcCard> {
    return this.cardsService.create(createCardDto);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.cards.write)
  @ApiOperation({ summary: 'Update an NFC card' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Updated card' })
  @ApiNotFoundResponse({ description: 'Card not found' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateCardDto: UpdateCardDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<NfcCard> {
    return this.cardsService.update(id, updateCardDto, this.readCtx(user));
  }

  @Post(':id/block')
  @HttpCode(200)
  @RequirePermissions(PERMISSIONS.cards.write)
  @ApiOperation({
    operationId: 'cardsBlock',
    summary: 'Block an NFC card',
    description: 'Blocked cards are rejected by **POST /swaps/nfc-tap** and **POST /swaps/assign** (`swaps.cardInactive`). Blocking a blocked card is a no-op.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Card, now blocked' })
  @ApiNotFoundResponse({ description: 'Card not found' })
  block(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser): Promise<CardReadView> {
    return this.cardsService.setStatus(id, 'blocked', this.readCtx(user));
  }

  @Post(':id/unblock')
  @HttpCode(200)
  @RequirePermissions(PERMISSIONS.cards.write)
  @ApiOperation({
    operationId: 'cardsUnblock',
    summary: 'Unblock an NFC card',
    description: 'Sets the card back to `active`. An expired card still fails swaps (`swaps.cardExpired`) until its `expiresAt` is moved or cleared.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Card, now active' })
  @ApiNotFoundResponse({ description: 'Card not found' })
  unblock(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser): Promise<CardReadView> {
    return this.cardsService.setStatus(id, 'active', this.readCtx(user));
  }

  @Post(':id/unlink')
  @HttpCode(200)
  @RequirePermissions(PERMISSIONS.cards.write)
  @ApiOperation({
    operationId: 'cardsUnlink',
    summary: 'Detach an NFC card from its user',
    description: 'Clears `userId`; status and expiry are kept. The card cannot start a swap (`swaps.cardUnassigned`) until it is assigned again with **PATCH /cards/:id**. Past swaps keep their card.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Card, now unassigned' })
  @ApiBadRequestResponse({ description: '`cards.cardNotLinked` when the card has no user' })
  @ApiNotFoundResponse({ description: 'Card not found' })
  unlink(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser): Promise<CardReadView> {
    return this.cardsService.unlink(id, this.readCtx(user));
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.cards.delete)
  @ApiOperation({ summary: 'Delete an NFC card' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Deleted card' })
  @ApiNotFoundResponse({ description: 'Card not found' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser): Promise<NfcCard> {
    return this.cardsService.remove(id, this.readCtx(user));
  }
}
