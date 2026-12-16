import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, Res } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { PERMISSIONS } from '../auth/permission-catalog.js';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { RequirePermissions } from '../auth/require-permissions.decorator.js';
import { ApiPaginatedOkResponse } from '../pagination/api-paginated-ok-response.decorator.js';
import { sendPage, toPageRequest } from '../pagination/pagination.js';
import type { SaleDetailView, SaleListView } from './sale-read-view.js';
import {
  CancelSaleDto,
  CreateSaleDto,
  HandoverSaleDto,
  ListSalesQueryDto,
  RecordSalePaymentDto,
  UpdateSaleDto,
} from './sale.dtos.js';
import { SalesService } from './sales.service.js';

@ApiBearerAuth('JWT-auth')
@ApiTags('Sales')
@Controller('sales')
export class SalesController {
  constructor(private readonly salesService: SalesService) {}

  private readCtx(user: AuthenticatedUser): ReadScopeContext {
    return { user, isAdminBypass: user.adminBypass };
  }

  @Get()
  @RequirePermissions(PERMISSIONS.sales.read)
  @ApiOperation({
    summary: 'List bike sales',
    description:
      'Back office sees every sale; an owner sees the sales made to their fleet. `overdue=true` returns handed-over sales with instalments past due.',
  })
  @ApiPaginatedOkResponse('Sales, newest first')
  async findAll(
    @Query() query: ListSalesQueryDto,
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SaleListView[]> {
    return sendPage(res, await this.salesService.findAll(this.readCtx(user), query, toPageRequest(query)));
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.sales.read)
  @ApiOperation({ summary: 'Get a sale with payments, instalment schedule, arrears and handover movements' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Sale' })
  @ApiNotFoundResponse({ description: 'Sale not found' })
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser): Promise<SaleDetailView> {
    return this.salesService.findOne(id, this.readCtx(user));
  }

  @Post()
  @RequirePermissions(PERMISSIONS.sales.write)
  @ApiOperation({
    summary: 'Record a bike sale',
    description:
      'Holds a warehouse-stock bike for the buyer (status `reserved`). The bike leaves stock at handover. Set `riderUserId` to the owner’s own portal user when the buyer rides the bike.',
  })
  @ApiCreatedResponse({ description: 'Created sale' })
  create(@Body() data: CreateSaleDto, @CurrentUser() user: AuthenticatedUser): Promise<SaleDetailView> {
    return this.salesService.create(data, this.readCtx(user));
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.sales.write)
  @ApiOperation({
    summary: 'Edit a reserved sale',
    description: 'Price and plan can change only until the first payment; rider, warranty and notes until handover.',
  })
  @ApiParam({ name: 'id', type: Number })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() data: UpdateSaleDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<SaleDetailView> {
    return this.salesService.update(id, data, this.readCtx(user));
  }

  @Post(':id/payments')
  @RequirePermissions(PERMISSIONS.sales.write)
  @ApiOperation({
    summary: 'Record a payment against a sale',
    description:
      'Posts to the ledger (`bike_sale_payment`, credited to Bike Sales). `wallet` debits the owner’s fleet wallet. A payment that clears the balance of a handed-over sale marks it `paid_off`.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiCreatedResponse({ description: 'Updated sale' })
  recordPayment(
    @Param('id', ParseIntPipe) id: number,
    @Body() data: RecordSalePaymentDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<SaleDetailView> {
    return this.salesService.recordPayment(id, data, this.readCtx(user));
  }

  @Post(':id/handover')
  @RequirePermissions(PERMISSIONS.sales.handover)
  @ApiOperation({
    summary: 'Hand the bike over to its buyer',
    description:
      'Issues the bike from stock to the owner with a pack from stock (the pack stays a company asset) and optionally a rider. Requires the full price (full plan) or the deposit (instalment plan) to be paid. The `issue_to_owner` inventory movement records the sale.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiCreatedResponse({ description: 'Updated sale' })
  handover(
    @Param('id', ParseIntPipe) id: number,
    @Body() data: HandoverSaleDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<SaleDetailView> {
    return this.salesService.handover(id, data, this.readCtx(user));
  }

  @Post(':id/cancel')
  @RequirePermissions(PERMISSIONS.sales.cancel)
  @ApiOperation({
    summary: 'Cancel a sale before handover',
    description: 'Releases the bike. With `refund: true` every payment is reversed in the ledger.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiCreatedResponse({ description: 'Cancelled sale' })
  cancel(
    @Param('id', ParseIntPipe) id: number,
    @Body() data: CancelSaleDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<SaleDetailView> {
    return this.salesService.cancel(id, data, this.readCtx(user));
  }
}
