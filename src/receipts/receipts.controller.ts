import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../auth/permission-catalog.js';
import { RequirePermissions } from '../auth/require-permissions.decorator.js';
import { ReceiptListQueryDto } from './receipt-list-query.dto.js';
import { ReceiptsService, type AgentReceiptRow } from './receipts.service.js';
import type { AgentTopUpReceiptDocument } from './top-up-receipt.types.js';

/** Most rows `GET /receipts` returns; `truncated` says when the period holds more. */
export const RECEIPT_LIST_LIMIT = 500;

/** Back office: any agent's top-up receipts. Agents read their own under `/agents/me/receipts`. */
@ApiBearerAuth('JWT-auth')
@ApiTags('Receipts')
@Controller('receipts')
export class ReceiptsController {
  constructor(private readonly receipts: ReceiptsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.receipts.read)
  @ApiOperation({
    summary: "One agent's top-up receipts over a period",
    description: `Newest first, at most ${RECEIPT_LIST_LIMIT}; \`truncated\` when \`[from, to)\` holds more.`,
  })
  @ApiOkResponse({ description: 'Receipt rows' })
  list(@Query() query: ReceiptListQueryDto): Promise<{ rows: AgentReceiptRow[]; truncated: boolean }> {
    const { agentId, ...range } = query;
    return this.receipts.listAgentReceiptRows(agentId, range, RECEIPT_LIST_LIMIT);
  }

  @Get(':receiptNumber')
  @RequirePermissions(PERMISSIONS.receipts.read)
  @ApiOperation({
    summary: 'View any agent top-up receipt',
    description: 'The receipt as issued. Not counted as a reprint.',
  })
  @ApiParam({ name: 'receiptNumber', type: String })
  @ApiNotFoundResponse({ description: 'No receipt with this number' })
  view(@Param('receiptNumber') receiptNumber: string): Promise<AgentTopUpReceiptDocument> {
    return this.receipts.viewReceipt(receiptNumber, { backOffice: true });
  }
}
