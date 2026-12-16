import { Injectable, NotFoundException } from '@nestjs/common';
import { param } from '@prisma/orm-postgres/relational-core/expression';
import { DEFAULT_CURRENCY } from '../config/default-currency.js';
import { apiBadRequest } from '../errors/api-error.js';
import { AgentsCodes } from '../errors/codes.js';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { agentReadScope, denyOrNotFoundForScopedRead } from '../auth/read-scope.js';
import { LedgerService } from '../ledger/ledger.service.js';
import { fromCents, toCents } from '../ledger/money.js';
import { readAgentCommissionConfig } from '../receipts/agent-commission.js';
import { ReceiptsService } from '../receipts/receipts.service.js';
import type { AgentTopUpResponse } from '../receipts/top-up-receipt.types.js';
import { INT4, rangeEcho, rangeParams } from '../reconciliation/range-params.js';
import type { ReconciliationRangeQueryDto } from '../reconciliation/reconciliation-range.dto.js';
import { asNumeric, isUniqueViolation, withoutUndefined } from '../prisma/errors.js';
import type { Agent, AgentTopUpReceipt, LedgerTransaction, SafeUser } from '../prisma/types.js';
import { PrismaService } from '../prisma.service.js';
import type { AgentTopUpDto } from './agent-top-up.dto.js';
import { assertUserActiveForAssignment } from '../users/assert-user-active.js';
import { CreateAgentDto } from './create-agent.dto.js';
import { UpdateAgentDto } from './update-agent.dto.js';

export type TopUpTarget = {
  kind: 'rider' | 'owner';
  name: string;
  walletId: number;
  currency: string;
};

/** Rows returned by `GET /agents/me/commissions`; totals always cover the whole range. */
export const MY_COMMISSION_ROWS_LIMIT = 500;

export type AgentCommissionRow = {
  receiptNumber: string;
  createdAt: string;
  customerKind: 'rider' | 'owner';
  customerName: string;
  cashCollected: number;
  rateBps: number;
  commission: number;
};

export type AgentCommissionReport = {
  range: { from: string | null; to: string | null };
  currency: string;
  /** The rate in force now; each row carries the rate it was paid at. */
  rateBps: number;
  totals: { topUps: number; cashCollected: number; commission: number };
  rows: AgentCommissionRow[];
  /** More than `MY_COMMISSION_ROWS_LIMIT` top-ups in the range: only the newest rows are listed. */
  truncated: boolean;
};

@Injectable()
export class AgentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly receipts: ReceiptsService,
  ) {}

  private agentQuery() {
    return this.prisma.db.orm.public.Agent.include('portalUser').include('wallet');
  }

  async findAll(ctx: ReadScopeContext) {
    const scope = agentReadScope(ctx);
    const ordered = this.agentQuery().orderBy((agent) => agent.createdAt.desc());

    if (scope.mode === 'unrestricted') {
      return ordered.all();
    }

    return ordered.where({ userId: scope.userId }).all();
  }

  async findOne(id: number, ctx: ReadScopeContext) {
    const agent = await this.agentQuery().first({ id });

    if (!agent) {
      throw new NotFoundException(`Agent with id ${id} not found`);
    }

    const scope = agentReadScope(ctx);
    if (scope.mode === 'self' && agent.userId !== scope.userId) {
      denyOrNotFoundForScopedRead(ctx, 'not_owner');
    }

    return agent;
  }

  async create(data: CreateAgentDto): Promise<Agent> {
    const portalUser = await this.assertPortalUser(data.userId);
    const displayName =
      [portalUser.firstName, portalUser.lastName].filter(Boolean).join(' ').trim() ||
      portalUser.username;

    try {
      return await this.prisma.db.transaction(async (tx) => {
        const agent = await tx.orm.public.Agent.include('portalUser').include('wallet').create({
          name: displayName,
          email: portalUser.email,
          phone: portalUser.phone,
          status: data.status ?? 'active',
          userId: data.userId,
        });

        await tx.orm.public.Wallet.create({
          agentId: agent.id,
          balance: asNumeric(0),
          currency: DEFAULT_CURRENCY,
        });

        const loaded = await tx.orm.public.Agent.include('portalUser').include('wallet').first({
          id: agent.id,
        });

        if (!loaded) {
          throw new NotFoundException(`Agent with id ${agent.id} not found`);
        }

        return loaded;
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        apiBadRequest(AgentsCodes.duplicateAgent);
      }
      throw error;
    }
  }

  async update(id: number, data: UpdateAgentDto, ctx: ReadScopeContext): Promise<Agent> {
    await this.findOne(id, ctx);

    if (data.userId !== undefined && data.userId != null) {
      await this.assertPortalUser(data.userId);
    }

    try {
      const agent = await this.agentQuery()
        .where({ id })
        .update(
          withoutUndefined({
            name: data.name,
            email: data.email,
            phone: data.phone,
            status: data.status,
            userId: data.userId,
          }),
        );

      if (!agent) {
        throw new NotFoundException(`Agent with id ${id} not found`);
      }

      return agent;
    } catch (error) {
      if (isUniqueViolation(error)) {
        apiBadRequest(AgentsCodes.duplicatePortalUser);
      }
      throw error;
    }
  }

  /** Deactivates the agent (receipts and float history must stay); refused while float remains. */
  async remove(id: number, ctx: ReadScopeContext): Promise<Agent> {
    const existing = await this.findOne(id, ctx);

    if (existing.wallet && Number(existing.wallet.balance) !== 0) {
      apiBadRequest(AgentsCodes.floatNotEmpty);
    }

    const agent = await this.prisma.db.orm.public.Agent.where({ id }).update({ status: 'inactive' });

    if (!agent) {
      throw new NotFoundException(`Agent with id ${id} not found`);
    }

    return agent;
  }

  /** Exact phone lookup only: agents must not be able to browse the rider/owner directory by name. */
  async findTopUpTarget(query: string): Promise<TopUpTarget> {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      apiBadRequest(AgentsCodes.searchTooShort);
    }
    return this.findTopUpTargetByPhone(trimmed);
  }

  private riderDisplayName(user: {
    firstName: string | null;
    lastName: string | null;
    username: string;
  }): string {
    const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
    return name || user.username;
  }

  private async findTopUpTargetByPhone(phone: string): Promise<TopUpTarget> {
    const user = await this.prisma.db.orm.public.User.first({ phone });

    if (user?.type === 'rider') {
      const wallet = await this.prisma.db.orm.public.Wallet.first({ userId: user.id });
      if (!wallet) {
        throw new NotFoundException('Rider wallet not found');
      }
      return {
        kind: 'rider',
        name: this.riderDisplayName(user),
        walletId: wallet.id,
        currency: wallet.currency,
      };
    }

    if (user?.type === 'owner') {
      const owner = await this.prisma.db.orm.public.Owner.first({ userId: user.id });
      if (!owner) {
        throw new NotFoundException('Owner not found');
      }
      return this.ownerTarget(owner.id, owner.name);
    }

    const owner = await this.prisma.db.orm.public.Owner.first({ phone });
    if (!owner) {
      throw new NotFoundException('No rider or owner matches that phone');
    }

    return this.ownerTarget(owner.id, owner.name);
  }

  /** Top-ups the agent sent and the commission credited to their float for them, newest first. */
  async listMyTransactions(actorUserId: number): Promise<LedgerTransaction[]> {
    return this.ledger.listTransactionsForActor(actorUserId, {
      kinds: ['agent_topup', 'agent_commission'],
    });
  }

  /** Commission the signed-in agent earned in `[from, to)`: totals plus one row per top-up. */
  async myCommissions(actorUserId: number, range: ReconciliationRangeQueryDto): Promise<AgentCommissionReport> {
    const rateBps = readAgentCommissionConfig().rateBps;
    const agent = await this.prisma.db.orm.public.Agent.include('wallet').first({ userId: actorUserId });
    if (!agent?.wallet) {
      apiBadRequest(AgentsCodes.floatWalletMissing);
    }

    const db = this.prisma.db;
    const agentId = param(agent.id, INT4);
    const { from, to } = rangeParams(range);
    const [totals, rows] = await Promise.all([
      db
        .query(
          db.raw.sql`
            SELECT COUNT(*)::int AS "topUps",
                   COALESCE(SUM(r."cashCollected"), 0) AS "cashCollected",
                   COALESCE(SUM(r."commissionAmount"), 0) AS "commission"
              FROM "public"."AgentTopUpReceipt" r
             WHERE r."agentId" = ${agentId}
               AND r."createdAt" >= ${from}
               AND r."createdAt" < ${to}`
            .returnsRow({ topUps: 'pg/int4@1', cashCollected: 'pg/numeric@1', commission: 'pg/numeric@1' })
            .build(),
        )
        .first(),
      // Customer names come from the live rows, so an erased account shows its placeholder name.
      db.query(
        db.raw.sql`
          SELECT r."receiptNumber" AS "receiptNumber",
                 r."createdAt" AS "createdAt",
                 CASE WHEN r."ownerId" IS NOT NULL THEN 'owner' ELSE 'rider' END AS "customerKind",
                 COALESCE(o."name", NULLIF(TRIM(CONCAT_WS(' ', u."firstName", u."lastName")), ''), u."username", '') AS "customerName",
                 r."cashCollected" AS "cashCollected",
                 r."commissionRateBps" AS "rateBps",
                 r."commissionAmount" AS "commission"
            FROM "public"."AgentTopUpReceipt" r
            LEFT JOIN "public"."User" u ON u."id" = r."riderUserId"
            LEFT JOIN "public"."Owner" o ON o."id" = r."ownerId"
           WHERE r."agentId" = ${agentId}
             AND r."createdAt" >= ${from}
             AND r."createdAt" < ${to}
           ORDER BY r."id" DESC
           LIMIT ${param(MY_COMMISSION_ROWS_LIMIT + 1, INT4)}`
          .returnsRow({
            receiptNumber: 'pg/text@1',
            createdAt: 'pg/timestamptz-date@1',
            customerKind: 'pg/text@1',
            customerName: 'pg/text@1',
            cashCollected: 'pg/numeric@1',
            rateBps: 'pg/int4@1',
            commission: 'pg/numeric@1',
          })
          .build(),
      ),
    ]);

    return {
      range: rangeEcho(range),
      currency: agent.wallet.currency,
      rateBps,
      totals: {
        topUps: totals?.topUps ?? 0,
        cashCollected: fromCents(toCents(totals?.cashCollected ?? 0)),
        commission: fromCents(toCents(totals?.commission ?? 0)),
      },
      rows: rows.slice(0, MY_COMMISSION_ROWS_LIMIT).map((row) => ({
        receiptNumber: row.receiptNumber,
        createdAt: row.createdAt.toISOString(),
        customerKind: row.customerKind === 'owner' ? 'owner' : 'rider',
        customerName: row.customerName,
        cashCollected: fromCents(toCents(row.cashCollected)),
        rateBps: row.rateBps,
        commission: fromCents(toCents(row.commission)),
      })),
      truncated: rows.length > MY_COMMISSION_ROWS_LIMIT,
    };
  }

  async topUp(actorUserId: number, dto: AgentTopUpDto): Promise<AgentTopUpResponse> {
    const agent = await this.prisma.db.orm.public.Agent.include('wallet').first({ userId: actorUserId });
    if (!agent?.wallet) {
      apiBadRequest(AgentsCodes.floatWalletMissing);
    }

    return this.receipts.topUpWithReceipt({
      actorUserId,
      agentId: agent.id,
      agentName: agent.name,
      agentWalletId: agent.wallet.id,
      targetWalletId: dto.walletId,
      amount: dto.amount,
      discountCode: dto.discountCode,
      note: dto.note,
      idempotencyKey: dto.idempotencyKey,
      locale: dto.locale,
    });
  }

  async getReceipt(receiptNumber: string, actorUserId: number, isAdminBypass: boolean) {
    return this.receipts.getReceiptForReprint(receiptNumber, actorUserId, isAdminBypass);
  }

  async listMyReceipts(actorUserId: number): Promise<AgentTopUpReceipt[]> {
    return this.receipts.listMyReceipts(actorUserId);
  }

  private async ownerTarget(ownerId: number, name: string): Promise<TopUpTarget> {
    const wallet = await this.prisma.db.orm.public.Wallet.first({ ownerId });
    if (!wallet) {
      throw new NotFoundException('Owner wallet not found');
    }
    return { kind: 'owner', name, walletId: wallet.id, currency: wallet.currency };
  }

  private async assertPortalUser(userId: number): Promise<SafeUser> {
    const user = await this.prisma.db.orm.public.User.first({ id: userId });
    if (!user) {
      apiBadRequest(AgentsCodes.userNotFound, { params: { userId } });
    }
    if (user.type !== 'agent') {
      apiBadRequest(AgentsCodes.linkedMustBeAgent);
    }
    if (user.ownerId != null) {
      apiBadRequest(AgentsCodes.portalNoOwnerId);
    }
    await assertUserActiveForAssignment(this.prisma, userId);
    const existingAgent = await this.prisma.db.orm.public.Agent.first({ userId });
    if (existingAgent) {
      apiBadRequest(AgentsCodes.profileExists);
    }
    return user;
  }
}
