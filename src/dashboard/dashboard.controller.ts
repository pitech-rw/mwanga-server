import { Controller, ForbiddenException, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { PERMISSIONS } from '../auth/permission-catalog.js';
import { PermissionsService } from '../auth/permissions.service.js';
import { isUnrestrictedRead } from '../auth/read-scope.js';
import { RequirePermissions } from '../auth/require-permissions.decorator.js';
import { DashboardFinanceService } from './dashboard-finance.service.js';
import { DashboardOverviewService } from './dashboard-overview.service.js';
import { type DashboardAccess, DashboardQueryDto } from './dashboard-query.dto.js';
import { DashboardRidersService } from './dashboard-riders.service.js';
import { DashboardSalesService } from './dashboard-sales.service.js';
import { DashboardStationsService } from './dashboard-stations.service.js';

const RANGE_NOTE =
  'Period metrics cover `[from, to)`, with days counted in `tz` (an IANA time zone, default UTC); no bounds means all time. ' +
  '`live` holds state now and follow-up lists (`live=false` leaves it out, for comparison fetches). ' +
  '`thresholds` echoes the cut-offs the lists use.';

@ApiBearerAuth('JWT-auth')
@ApiTags('Dashboard')
@Controller('dashboard')
export class DashboardController {
  constructor(
    private readonly overviewService: DashboardOverviewService,
    private readonly ridersService: DashboardRidersService,
    private readonly stationsService: DashboardStationsService,
    private readonly financeService: DashboardFinanceService,
    private readonly salesService: DashboardSalesService,
    private readonly permissions: PermissionsService,
  ) {}

  /** Money figures on the shared tabs follow `reconciliation:read`, the Revenue page's permission. */
  private async access(user: AuthenticatedUser): Promise<DashboardAccess> {
    const names = await this.permissions.getPermissionNamesForRole(user.roleId);
    return { money: this.permissions.satisfiesRequired(names, [PERMISSIONS.reconciliation.read]) };
  }

  @Get('overview')
  @RequirePermissions(PERMISSIONS.dashboard.read)
  @ApiOperation({
    summary: 'Overview: completed swaps per day and its inputs, and what needs attention now',
    description: `Completed, failed and cancelled swaps (each counted by its own outcome time), completion rate, active riders, swaps per rider per day, SOC and kWh handed over, time to complete; daily and hour-of-day series. \`revenue\` (net swap revenue, as on the Revenue page) is null without \`reconciliation:read\`. Live: pack readiness, stations short of ready packs, packs charging untouched, swaps open too long, open incidents, ledger health. ${RANGE_NOTE}`,
  })
  @ApiOkResponse({ description: 'Overview tab' })
  async overview(@Query() query: DashboardQueryDto, @CurrentUser() user: AuthenticatedUser) {
    return this.overviewService.overview(query, await this.access(user));
  }

  @Get('riders')
  @RequirePermissions(PERMISSIONS.dashboard.read)
  @ApiOperation({
    summary: 'Riders: active riders, sign-ups, swap frequency and segments',
    description: `Active riders in the period and over the last 1, 7 and 30 days, stickiness, sign-ups and first swaps, swap-frequency buckets, rider segments, top-ups. Live: lapsed riders, riders whose wallet cannot pay for a swap, bikes (idle ones listed), riders on a bike with no usable card. Lists leave out erased users. ${RANGE_NOTE}`,
  })
  @ApiOkResponse({ description: 'Riders tab' })
  riders(@Query() query: DashboardQueryDto) {
    return this.ridersService.riders(query);
  }

  @Get('stations')
  @RequirePermissions(PERMISSIONS.dashboard.read)
  @ApiOperation({
    summary: 'Stations & batteries: per-station throughput and service, pack fleet health',
    description: `Per station: swaps, share, completion rate, minutes from assignment to completion (p50, p90), swappers, refunds, SOC in and out, net revenue (null without \`reconciliation:read\`). Battery incidents per 1,000 swaps, by manufacturer and model. Live: shelf stock per station, packs by status and place, packs per active bike, battery turns, state-of-health and cycle buckets, replacement watchlist. ${RANGE_NOTE}`,
  })
  @ApiOkResponse({ description: 'Stations & batteries tab' })
  async stations(@Query() query: DashboardQueryDto, @CurrentUser() user: AuthenticatedUser) {
    return this.stationsService.stations(query, await this.access(user));
  }

  @Get('finance')
  @RequirePermissions(PERMISSIONS.reconciliation.read)
  @ApiOperation({
    summary: 'Finance & agents: revenue, refunds, top-ups, commission, agent activity and balances',
    description: `Net swap revenue, VAT, refunds and refund rate (from the Revenue page's report), revenue per active rider, top-up cash, wallet credit, promo and commission, agent activity, receipt/ledger mismatches, bike-sale cash. Live: customer prepaid, agent float and company balances, days of fees the prepaid balance covers, agents short of float, ledger health. ${RANGE_NOTE}`,
  })
  @ApiOkResponse({ description: 'Finance & agents tab' })
  finance(@Query() query: DashboardQueryDto) {
    return this.financeService.finance(query);
  }

  @Get('sales')
  @RequirePermissions(PERMISSIONS.sales.read)
  @ApiOperation({
    summary: 'Sales & financing: bikes sold, collections and credit risk',
    description: `Sales booked (value, discount, plan mix), handovers, collections by method. Live: pipeline, outstanding balance, collection rate, PAR1/PAR7/PAR30 and aging, instalments due in the next days, bikes sold on credit that have not swapped lately, stock. Back office and sales managers only: owners, who also hold \`sales:read\`, are refused. ${RANGE_NOTE}`,
  })
  @ApiOkResponse({ description: 'Sales & financing tab' })
  @ApiForbiddenResponse({ description: 'Caller reads only their own sales (owner portal)' })
  sales(@Query() query: DashboardQueryDto, @CurrentUser() user: AuthenticatedUser) {
    if (!isUnrestrictedRead({ user, isAdminBypass: user.adminBypass })) {
      throw new ForbiddenException('The sales dashboard covers every sale; your access is limited to your own');
    }
    return this.salesService.sales(query);
  }
}
