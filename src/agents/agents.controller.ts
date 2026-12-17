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
import type { Agent, AgentTopUpReceipt, LedgerTransaction } from '../prisma/types.js';
import type { AgentTopUpReceiptDocument, AgentTopUpResponse } from '../receipts/top-up-receipt.types.js';
import { ReconciliationRangeQueryDto } from '../reconciliation/reconciliation-range.dto.js';
import { AgentTopUpDto, TopUpTargetNfcDto, TopUpTargetQueryDto } from './agent-top-up.dto.js';
import { AgentsService, type AgentCommissionReport, type TopUpTarget } from './agents.service.js';
import { CreateAgentDto } from './create-agent.dto.js';
import { UpdateAgentDto } from './update-agent.dto.js';

@ApiBearerAuth('JWT-auth')
@ApiTags('Agents')
@Controller('agents')
export class AgentsController {
  constructor(private readonly agentsService: AgentsService) {}

  private readCtx(user: AuthenticatedUser): ReadScopeContext {
    return { user, isAdminBypass: user.adminBypass };
  }

  @Get('top-up-targets')
  @RequirePermissions(PERMISSIONS.wallets.agentTopup)
  @ApiOperation({
    summary: 'Find rider and owner wallets by exact phone or part of a name',
    description: 'Returns up to 20 matches, exact phone matches first; an empty list when none match.',
  })
  findTopUpTargets(@Query() query: TopUpTargetQueryDto): Promise<TopUpTarget[]> {
    return this.agentsService.findTopUpTargets(query.q);
  }

  @Post('top-up-targets/nfc')
  @HttpCode(200)
  @RequirePermissions(PERMISSIONS.wallets.agentTopup)
  @ApiOperation({
    summary: 'Find the rider or owner wallet behind a tapped NFC card',
    description:
      'Same shape as one `GET /agents/top-up-targets` match. POST keeps the card token out of URLs and access logs.',
  })
  @ApiOkResponse({ description: 'The card holder\'s wallet' })
  @ApiNotFoundResponse({ description: 'No card with this token, or no active rider or owner holds it' })
  findTopUpTargetByNfc(@Body() dto: TopUpTargetNfcDto): Promise<TopUpTarget> {
    return this.agentsService.findTopUpTargetByNfc(dto.nfcToken);
  }

  @Post('top-ups')
  @RequirePermissions(PERMISSIONS.wallets.agentTopup)
  @ApiOperation({ summary: 'Move agent float into a rider or owner wallet' })
  @ApiCreatedResponse({ description: 'Ledger transaction and optional rider receipt document' })
  topUp(
    @Body() dto: AgentTopUpDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AgentTopUpResponse> {
    return this.agentsService.topUp(user.sub, dto);
  }

  @Get('receipts/:receiptNumber')
  @RequirePermissions(PERMISSIONS.wallets.agentTopup)
  @ApiOperation({ summary: 'Reprint an agent rider top-up receipt snapshot' })
  @ApiParam({ name: 'receiptNumber', type: String })
  getReceipt(
    @Param('receiptNumber') receiptNumber: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AgentTopUpReceiptDocument> {
    return this.agentsService.getReceipt(receiptNumber, user.sub, user.adminBypass);
  }

  @Get('me/receipts')
  @RequirePermissions(PERMISSIONS.wallets.agentTopup)
  @ApiOperation({ summary: 'List rider top-up receipts issued by the signed-in agent' })
  listMyReceipts(@CurrentUser() user: AuthenticatedUser): Promise<AgentTopUpReceipt[]> {
    return this.agentsService.listMyReceipts(user.sub);
  }

  @Get('me/receipts/:receiptNumber')
  @RequirePermissions(PERMISSIONS.wallets.agentTopup)
  @ApiOperation({
    summary: 'View one of the signed-in agent\'s top-up receipts',
    description: 'The receipt as issued. Unlike `GET /agents/receipts/:receiptNumber`, this is not counted as a reprint.',
  })
  @ApiParam({ name: 'receiptNumber', type: String })
  @ApiNotFoundResponse({ description: 'No receipt with this number' })
  viewMyReceipt(
    @Param('receiptNumber') receiptNumber: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AgentTopUpReceiptDocument> {
    return this.agentsService.viewMyReceipt(receiptNumber, user.sub);
  }

  @Get('me/transactions')
  @RequirePermissions(PERMISSIONS.wallets.read)
  @ApiOperation({ summary: 'Ledger entries for top-ups performed by the signed-in agent, and their commission' })
  @ApiOkResponse({ description: 'Agent top-up and commission transactions (newest first)' })
  listMyTransactions(@CurrentUser() user: AuthenticatedUser): Promise<LedgerTransaction[]> {
    return this.agentsService.listMyTransactions(user.sub);
  }

  @Get('me/commissions')
  @RequirePermissions(PERMISSIONS.wallets.agentTopup)
  @ApiOperation({
    summary: 'Commission earned by the signed-in agent',
    description:
      'Totals for `[from, to)` and one row per top-up (newest first, at most 500; `truncated` when there are more). `rateBps` is the rate in force now; each row carries the rate it was paid at.',
  })
  myCommissions(
    @CurrentUser() user: AuthenticatedUser,
    @Query() range: ReconciliationRangeQueryDto,
  ): Promise<AgentCommissionReport> {
    return this.agentsService.myCommissions(user.sub, range);
  }

  @Get()
  @RequirePermissions(PERMISSIONS.agents.read)
  @ApiOperation({ summary: 'List agents' })
  findAll(@CurrentUser() user: AuthenticatedUser): Promise<Agent[]> {
    return this.agentsService.findAll(this.readCtx(user));
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.agents.read)
  @ApiOperation({ summary: 'Get agent by ID' })
  @ApiParam({ name: 'id', type: Number })
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser): Promise<Agent> {
    return this.agentsService.findOne(id, this.readCtx(user));
  }

  @Post()
  @RequirePermissions(PERMISSIONS.agents.write)
  @ApiOperation({ summary: 'Link an existing agent user account and create float wallet' })
  @ApiCreatedResponse({ description: 'Created agent' })
  create(@Body() createAgentDto: CreateAgentDto): Promise<Agent> {
    return this.agentsService.create(createAgentDto);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.agents.write)
  @ApiOperation({ summary: 'Update agent' })
  @ApiParam({ name: 'id', type: Number })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateAgentDto: UpdateAgentDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Agent> {
    return this.agentsService.update(id, updateAgentDto, this.readCtx(user));
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.agents.delete)
  @ApiOperation({ summary: 'Delete agent' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ description: 'Deleted agent' })
  @ApiNotFoundResponse({ description: 'Agent not found' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthenticatedUser): Promise<Agent> {
    return this.agentsService.remove(id, this.readCtx(user));
  }
}
