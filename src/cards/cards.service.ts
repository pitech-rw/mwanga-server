import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { apiBadRequest } from '../errors/api-error.js';
import { CardsCodes } from '../errors/codes.js';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { cardReadScope, denyOrNotFoundForScopedRead } from '../auth/read-scope.js';
import { cardIdsSeenAtStation } from '../auth/swapper-station-assets.js';
import { isUniqueViolation, withoutUndefined } from '../prisma/errors.js';
import type { NfcCard } from '../prisma/types.js';
import { PrismaService } from '../prisma.service.js';
import { toCardReadView, type CardReadView } from './card-read-view.js';
import { assertUserActiveForAssignment } from '../users/assert-user-active.js';
import type { NfcCardStatus } from './card-usability.js';
import { CreateCardDto } from './create-card.dto.js';
import { UpdateCardDto } from './update-card.dto.js';
import { listPage, pageRows, type Page, type PageRequest } from '../pagination/pagination.js';

@Injectable()
export class CardsService {
  constructor(private readonly prisma: PrismaService) {}

  private cardQuery() {
    return this.prisma.db.orm.public.NfcCard.include('user', (user) => user.include('riderWallet'));
  }

  private mapCards(rows: Awaited<ReturnType<ReturnType<typeof this.cardQuery>['all']>>): CardReadView[] {
    return rows.map((row) => toCardReadView(row));
  }

  async findAll(ctx: ReadScopeContext, page: PageRequest | null = null): Promise<Page<CardReadView>> {
    const scope = cardReadScope(ctx);
    const query = this.cardQuery();
    const present = (rows: Page<Parameters<typeof this.mapCards>[0][number]>): Page<CardReadView> => ({
      items: this.mapCards(rows.items),
      nextCursor: rows.nextCursor,
    });

    if (scope.mode === 'unrestricted') {
      return present(await listPage(query, page));
    }

    if (scope.mode === 'agent') {
      return present(await listPage(query.where({ userId: scope.userId }), page));
    }

    const own = await this.cardQuery().where({ userId: scope.userId }).all();
    const seenIds = await cardIdsSeenAtStation(this.prisma, scope.stationId);
    const byId = new Map(own.map((c) => [c.id, c]));

    for (const cardId of seenIds) {
      if (!byId.has(cardId)) {
        const row = await this.cardQuery().first({ id: cardId });
        if (row) {
          byId.set(cardId, row);
        }
      }
    }

    // One station's cards: merged from two queries, so paged in memory.
    return present(pageRows([...byId.values()].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()), page));
  }

  async findOne(id: number, ctx: ReadScopeContext): Promise<CardReadView> {
    const card = await this.cardQuery().first({ id });

    if (!card) {
      throw new NotFoundException(`NFC card with id ${id} not found`);
    }

    const scope = cardReadScope(ctx);
    const view = toCardReadView(card);

    if (scope.mode === 'unrestricted') {
      return view;
    }
    if (scope.mode === 'agent') {
      if (card.userId !== scope.userId) {
        denyOrNotFoundForScopedRead(ctx, 'not_owner');
      }
      return view;
    }

    if (card.userId === scope.userId) {
      return view;
    }

    const seenIds = await cardIdsSeenAtStation(this.prisma, scope.stationId);
    if (!seenIds.includes(card.id)) {
      denyOrNotFoundForScopedRead(ctx, 'wrong_station');
    }
    return view;
  }

  private async presentCard(id: number): Promise<CardReadView> {
    const row = await this.cardQuery().first({ id });
    if (!row) {
      throw new NotFoundException(`NFC card with id ${id} not found`);
    }
    return toCardReadView(row);
  }

  async create(data: CreateCardDto): Promise<CardReadView> {
    const expiresAt = data.expiresAt != null ? new Date(data.expiresAt) : null;
    if (expiresAt && expiresAt.getTime() <= Date.now()) {
      apiBadRequest(CardsCodes.expiryInPast);
    }
    if (data.userId != null) {
      await assertUserActiveForAssignment(this.prisma, data.userId);
    }
    try {
      const created = await this.prisma.db.orm.public.NfcCard.create({
        token: data.token,
        serialNumber: data.serialNumber,
        type: data.type,
        status: data.status ?? 'active',
        userId: data.userId,
        expiresAt,
      });
      return this.presentCard(created.id);
    } catch (error) {
      if (isUniqueViolation(error)) {
        apiBadRequest(CardsCodes.duplicateCard);
      }

      throw error;
    }
  }

  async update(id: number, data: UpdateCardDto, ctx: ReadScopeContext): Promise<CardReadView> {
    await this.findOne(id, ctx);

    if (data.userId != null) {
      await assertUserActiveForAssignment(this.prisma, data.userId);
    }

    try {
      const card = await this.prisma.db.orm.public.NfcCard.where({ id }).update(
          withoutUndefined({
            token: data.token,
            serialNumber: data.serialNumber,
            type: data.type,
            status: data.status,
            // Allow null to unassign the rider (withoutUndefined strips undefined only).
            userId: data.userId === undefined ? undefined : data.userId,
            // null removes the expiry.
            expiresAt:
              data.expiresAt === undefined ? undefined : data.expiresAt === null ? null : new Date(data.expiresAt),
          }),
        );

      if (!card) {
        throw new NotFoundException(`NFC card with id ${id} not found`);
      }

      return this.presentCard(id);
    } catch (error) {
      if (isUniqueViolation(error)) {
        apiBadRequest(CardsCodes.duplicateCard);
      }

      throw error;
    }
  }

  private async audit(actor: AuthenticatedUser, cardId: number, action: string, details: string): Promise<void> {
    await this.prisma.db.orm.public.AuditLog.create({
      entityType: 'nfc_card',
      entityId: cardId,
      actor: `user:${actor.sub}`,
      action,
      details,
    });
  }

  /** Block (card stops working for swaps) or unblock. Same status again is a no-op. */
  async setStatus(id: number, status: NfcCardStatus, ctx: ReadScopeContext): Promise<CardReadView> {
    const existing = await this.findOne(id, ctx);
    if (existing.status === status) {
      return existing;
    }
    await this.prisma.db.orm.public.NfcCard.where({ id }).update({ status });
    await this.audit(
      ctx.user,
      id,
      status === 'blocked' ? 'card_blocked' : 'card_unblocked',
      `Card ${existing.serialNumber} ${status === 'blocked' ? 'blocked' : 'unblocked'}`,
    );
    return this.presentCard(id);
  }

  /** Detach the card from its user. Status and expiry are kept; past swaps keep their `cardId`. */
  async unlink(id: number, ctx: ReadScopeContext): Promise<CardReadView> {
    const existing = await this.findOne(id, ctx);
    if (existing.userId == null) {
      apiBadRequest(CardsCodes.cardNotLinked);
    }
    await this.prisma.db.orm.public.NfcCard.where({ id }).update({ userId: null });
    await this.audit(ctx.user, id, 'card_unlinked', `Card ${existing.serialNumber} unlinked from user ${existing.userId}`);
    return this.presentCard(id);
  }

  async remove(id: number, ctx: ReadScopeContext): Promise<CardReadView> {
    const existing = await this.findOne(id, ctx);

    const card = await this.prisma.db.orm.public.NfcCard.where({ id }).delete();

    if (!card) {
      throw new NotFoundException(`NFC card with id ${id} not found`);
    }

    return existing;
  }
}
