import { Injectable, NotFoundException } from '@nestjs/common';
import { and, or } from '@prisma/orm-postgres/orm-client';
import { param } from '@prisma/orm-postgres/relational-core/expression';
import { DEFAULT_CURRENCY } from '../config/default-currency.js';
import { apiBadRequest } from '../errors/api-error.js';
import { AgentsCodes, SwapsCodes } from '../errors/codes.js';
import { assertCardUsable } from '../cards/card-usability.js';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { agentReadScope, denyOrNotFoundForScopedRead } from '../auth/read-scope.js';
import { LedgerService } from '../ledger/ledger.service.js';
import { fromCents, toCents } from '../ledger/money.js';
import { readAgentCommissionConfig } from '../receipts/agent-commission.js';
import { ReceiptsService, type AgentReceiptRow } from '../receipts/receipts.service.js';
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
  /** Last 3 digits of the holder's phone, to tell apart people with the same name; null without a phone. */
  phoneHint: string | null;
};

/** Most matches `GET /agents/top-up-targets` returns. */
export const TOP_UP_TARGET_LIMIT = 20;

/** Rows returned by `GET /agents/me/commissions`; totals always cover the whole range. */
export const MY_COMMISSION_ROWS_LIMIT = 500;

export type AgentCommissionRow = AgentReceiptRow;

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

  /**
   * appear (case-insensitive) in the first or last name, or the owner's name, so "doe jo" finds
   * "John Doe". 
   * Exact phone matches come first; at most `TOP_UP_TARGET_LIMIT` rows are returned.
   */
  async findTopUpTargets(query: string): Promise<TopUpTarget[]> {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      apiBadRequest(AgentsCodes.searchTooShort);
    }

    const orm = this.prisma.db.orm.public;
    // `\` is Postgres' default LIKE escape, so a typed `%` or `_` matches literally.
    const patterns = trimmed
      .split(/\s+/)
      .map((word) => `%${word.replace(/[\\%_]/g, '\\$&')}%`);

    const ownerPortalUserIds = (
      await orm.User.where({ phone: trimmed, type: 'owner', erasedAt: null }).select('id').all()
    ).map((user) => user.id);

    const [riders, owners] = await Promise.all([
      orm.User.where({ type: 'rider', isActive: true, erasedAt: null })
        .where((u) =>
          or(
            u.phone.eq(trimmed),
            and(...patterns.map((pattern) => or(u.firstName.ilike(pattern), u.lastName.ilike(pattern)))),
          ),
        )
        .include('riderWallet')
        .orderBy([(u) => u.firstName.asc(), (u) => u.lastName.asc(), (u) => u.id.asc()])
        .limit(TOP_UP_TARGET_LIMIT)
        .all(),
      orm.Owner.where({ status: 'active' })
        .where((o) =>
          or(
            o.phone.eq(trimmed),
            ...(ownerPortalUserIds.length > 0 ? [o.userId.in(ownerPortalUserIds)] : []),
            and(...patterns.map((pattern) => o.name.ilike(pattern))),
          ),
        )
        .include('wallet')
        .include('portalUser')
        .orderBy([(o) => o.name.asc(), (o) => o.id.asc()])
        .limit(TOP_UP_TARGET_LIMIT)
        .all(),
    ]);

    const phoneHint = (phone: string | null | undefined) =>
      phone && phone.length >= 3 ? phone.slice(-3) : null;
    const matches: Array<TopUpTarget & { exactPhone: boolean }> = [];

    for (const user of riders) {
      if (!user.riderWallet) {
        continue;
      }
      matches.push({
        kind: 'rider',
        name: this.riderDisplayName(user),
        walletId: user.riderWallet.id,
        currency: user.riderWallet.currency,
        phoneHint: phoneHint(user.phone),
        exactPhone: user.phone === trimmed,
      });
    }

    for (const owner of owners) {
      if (!owner.wallet || owner.portalUser?.erasedAt != null) {
        continue;
      }
      matches.push({
        kind: 'owner',
        name: owner.name,
        walletId: owner.wallet.id,
        currency: owner.wallet.currency,
        phoneHint: phoneHint(owner.phone ?? owner.portalUser?.phone),
        exactPhone: owner.phone === trimmed || owner.portalUser?.phone === trimmed,
      });
    }

    return matches
      .sort((a, b) => Number(b.exactPhone) - Number(a.exactPhone) || a.name.localeCompare(b.name))
      .slice(0, TOP_UP_TARGET_LIMIT)
      .map(({ exactPhone: _exactPhone, ...target }) => target);
  }

  async findTopUpTargetByNfc(token: string): Promise<TopUpTarget> {
    const normalized = token.trim();
    if (normalized === '') {
      apiBadRequest(SwapsCodes.nfcTokenRequired);
    }

    const orm = this.prisma.db.orm.public;
    const card = await orm.NfcCard.first({ token: normalized });
    if (!card) {
      throw new NotFoundException('No NFC card found for this token');
    }
    assertCardUsable(card);
    if (card.userId == null) {
      apiBadRequest(SwapsCodes.cardUnassigned);
    }

    const user = await orm.User.where({ id: card.userId, erasedAt: null })
      .include('riderWallet')
      .include('proprietorOwner')
      .first();
    if (!user) {
      throw new NotFoundException('No rider or owner holds this card');
    }
    if (!user.isActive) {
      apiBadRequest(SwapsCodes.accountInactive);
    }

    const phoneHint = user.phone && user.phone.length >= 3 ? user.phone.slice(-3) : null;

    if (user.type === 'rider') {
      if (!user.riderWallet) {
        throw new NotFoundException('Rider wallet not found');
      }
      return {
        kind: 'rider',
        name: this.riderDisplayName(user),
        walletId: user.riderWallet.id,
        currency: user.riderWallet.currency,
        phoneHint,
      };
    }

    if (user.type === 'owner' && user.proprietorOwner) {
      const owner = user.proprietorOwner;
      if (owner.status !== 'active') {
        apiBadRequest(SwapsCodes.accountInactive);
      }
      const wallet = await orm.Wallet.first({ ownerId: owner.id });
      if (!wallet) {
        throw new NotFoundException('Owner wallet not found');
      }
      return {
        kind: 'owner',
        name: owner.name,
        walletId: wallet.id,
        currency: wallet.currency,
        phoneHint: owner.phone && owner.phone.length >= 3 ? owner.phone.slice(-3) : phoneHint,
      };
    }

    throw new NotFoundException('No rider or owner holds this card');
  }

  private riderDisplayName(user: { firstName: string | null; lastName: string | null; username: string }): string {
    const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
    return name || user.username;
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
    const [totals, list] = await Promise.all([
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
      this.receipts.listAgentReceiptRows(agent.id, range, MY_COMMISSION_ROWS_LIMIT),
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
      rows: list.rows,
      truncated: list.truncated,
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
      agentPhone: agent.phone,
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

  /** One of the signed-in agent's own receipts, for display; not counted as a reprint. */
  async viewMyReceipt(receiptNumber: string, actorUserId: number) {
    return this.receipts.viewReceipt(receiptNumber, { actorUserId });
  }

  async listMyReceipts(actorUserId: number): Promise<AgentTopUpReceipt[]> {
    return this.receipts.listMyReceipts(actorUserId);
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
