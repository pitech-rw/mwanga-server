import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../auth/permission-catalog.js';
import { RequirePermissions } from '../auth/require-permissions.decorator.js';
import { ReconciliationRangeQueryDto } from './reconciliation-range.dto.js';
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

  @Get('agents/:agentId/statement')
  @RequirePermissions(PERMISSIONS.reconciliation.read)
  @ApiOperation({
    summary: 'Agent cash & float statement',
    description:
      'Float bought, cash collected from riders/owners (receipts), promo absorbed by the company, wallet credit issued and float on hand. `reconciled` is true when float bought − cash collected = float on hand.',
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
      'Per UTC day: fees captured, VAT, refunds and net revenue from ledger lines. `mismatches` lists swaps marked captured with no fee ledger transaction (or the reverse).',
  })
  swapRevenue(@Query() range: ReconciliationRangeQueryDto) {
    return this.reconciliation.swapRevenue(range);
  }
}
