import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../auth/permission-catalog.js';
import { RequirePermissions } from '../auth/require-permissions.decorator.js';
import { TransactionLookupQueryDto } from './transaction-lookup-query.dto.js';
import { TransactionLookupService } from './transaction-lookup.service.js';
import type { TransactionLookupResult } from './transaction-lookup.types.js';

/** Back-office support: find a transaction from the number a customer has. */
@ApiBearerAuth('JWT-auth')
@ApiTags('Transactions')
@Controller('transactions')
export class TransactionLookupController {
  constructor(private readonly lookup: TransactionLookupService) {}

  @Get('lookup')
  @RequirePermissions(PERMISSIONS.receipts.read)
  @ApiOperation({
    summary: 'Find a transaction by receipt, sale, ledger or payment reference',
    description:
      '`kind` says what was found: `topUp` (agent top-up with its receipt, agent, customer, wallet balances and the wallet entries that followed), `sale` (open it with `GET /sales/:id`), or `ledger` (any other ledger entry, with wallet holders and its swap). `matchedBy` says which field matched. Read-only.',
  })
  @ApiOkResponse({ description: 'The transaction found' })
  @ApiNotFoundResponse({ description: '`lookup.notFound`: nothing has this number' })
  find(@Query() query: TransactionLookupQueryDto): Promise<TransactionLookupResult> {
    return this.lookup.lookup(query.q);
  }
}
