import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../auth/permission-catalog.js';
import { RequirePermissions } from '../auth/require-permissions.decorator.js';
import { ReconciliationRangeQueryDto, SwapRevenueQueryDto } from './reconciliation-range.dto.js';
import { ReconciliationService } from './reconciliation.service.js';

@ApiBearerAuth('JWT-auth')
@ApiTags('Reconciliation')
@Controller('reconciliation')
export class ReconciliationController {
  constructor(private readonly reconciliation: ReconciliationService) {}

  @Get('summary')
  @RequirePermissions(PERMISSIONS.reconciliation.read)
  @ApiOperation({
    summary: 'Cached balances vs ledger, trial balance and unbalanced transactions',
    description:
      'For every wallet, company account and system account: stored balance, net of its ledger lines (credit +, debit −) and the drift. `ledgerTotal` is always 0 for a healthy ledger. A non-zero per-account drift is an opening balance that was never posted (or a bug).',
  })
  @ApiOkResponse({ description: 'Reconciliation summary' })
  summary() {
    return this.reconciliation.summary();
  }

  @Get('agent-commissions')
  @RequirePermissions(PERMISSIONS.reconciliation.read)
  @ApiOperation({
    summary: 'Commission paid per agent over a period',
    description:
      'For every agent: top-ups, cash collected and commission earned in `[from, to)` (from top-up receipts), plus float on hand now. Agents with no top-ups in the range show zeros.',
  })
  agentCommissions(@Query() range: ReconciliationRangeQueryDto) {
    return this.reconciliation.agentCommissions(range);
  }

  @Get('agents/:agentId/statement')
  @RequirePermissions(PERMISSIONS.reconciliation.read)
  @ApiOperation({
    summary: 'Agent cash & float statement',
    description:
      'Float bought, cash collected from riders/owners (receipts), promo absorbed by the company, commission earned (ledger vs receipts), wallet credit issued and float on hand. `reconciled` is true when float bought − cash collected + commission + other movements = float on hand.',
  })
  @ApiParam({ name: 'agentId', type: Number })
  agentStatement(
    @Param('agentId', ParseIntPipe) agentId: number,
    @Query() range: ReconciliationRangeQueryDto,
  ) {
    return this.reconciliation.agentStatement(agentId, range);
  }

  @Get('swap-revenue')
  @RequirePermissions(PERMISSIONS.reconciliation.read)
  @ApiOperation({
    summary: 'Daily swap revenue from the ledger, cross-checked against swap records',
    description:
      'Per day in `tz` (an IANA time zone such as `Africa/Kigali`; default UTC): fees captured, VAT, refunds and net revenue from ledger lines, for `[from, to)`. `mismatches` lists swaps marked captured with no fee ledger transaction (or the reverse).',
  })
  swapRevenue(@Query() query: SwapRevenueQueryDto) {
    return this.reconciliation.swapRevenue(query);
  }
}
