import { Injectable, NotFoundException } from '@nestjs/common';
import { apiBadRequest } from '../errors/api-error.js';
import { SwapsCodes } from '../errors/codes.js';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { denyOrNotFoundForScopedRead, swapReadScope } from '../auth/read-scope.js';
import { isUniqueViolation, withoutUndefined } from '../prisma/errors.js';
import { PrismaService } from '../prisma.service.js';
import { buildSwapReadQuery } from './swap-read.query.js';
import { toSwapReadView, type SwapReadView } from './swap-read-view.js';
import { CreateSwapDto } from './create-swap.dto.js';
import { requireSwapper } from './require-swapper.js';
import { isOpenSwapStatus } from './swap-state-machine.js';
import { UpdateSwapDto } from './update-swap.dto.js';
import { listPage, mapPage, type Page, type PageRequest } from '../pagination/pagination.js';

@Injectable()
export class SwapsService {
  constructor(private readonly prisma: PrismaService) {}

  private swapReadQuery() {
    return buildSwapReadQuery(this.prisma.db);
  }

  async findAll(ctx: ReadScopeContext, page: PageRequest | null = null): Promise<Page<SwapReadView>> {
    const scope = swapReadScope(ctx);
    const query = this.swapReadQuery();

    const rows =
      scope.mode === 'unrestricted'
        ? await listPage(query, page)
        : scope.mode === 'rider'
          ? await listPage(query.where({ userId: scope.userId }), page)
          : await listPage(query.where({ stationId: scope.stationId }), page);

    return mapPage(rows, (row) => toSwapReadView(row));
  }

  async findOne(id: number, ctx: ReadScopeContext): Promise<SwapReadView> {
    const swap = await this.swapReadQuery().first({ id });

    if (!swap) {
      throw new NotFoundException(`Swap transaction with id ${id} not found`);
    }

    const scope = swapReadScope(ctx);
    if (scope.mode === 'unrestricted') {
      return toSwapReadView(swap);
    }
    if (scope.mode === 'rider') {
      if (swap.userId !== scope.userId) {
        denyOrNotFoundForScopedRead(ctx, 'not_owner');
      }
      return toSwapReadView(swap);
    }
    if (swap.stationId !== scope.stationId) {
      denyOrNotFoundForScopedRead(ctx, 'wrong_station');
    }
    return toSwapReadView(swap);
  }

  /** Manual record (admin). Always `initiated`, unpaid; no ledger or battery side-effects. */
  async create(data: CreateSwapDto): Promise<SwapReadView> {
    if (data.swapperId !== undefined) {
      await requireSwapper(this.prisma, data.swapperId);
    }

    try {
      return await this.prisma.db.transaction(async (tx) => {
        const created = await tx.orm.public.SwapTransaction.create({
          userId: data.userId,
          bikeId: data.bikeId,
          stationId: data.stationId,
          cardId: data.cardId,
          swapperId: data.swapperId,
          status: 'initiated',
          paymentStatus: 'pending',
          notes: data.notes,
        });

        const swap = await buildSwapReadQuery(tx).first({ id: created.id });

        if (!swap) {
          throw new NotFoundException(`Swap transaction with id ${created.id} not found`);
        }

        return toSwapReadView(swap);
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        apiBadRequest(SwapsCodes.createFailed);
      }

      throw error;
    }
  }

  /** Operational metadata only (swapper, notes) while the swap is still open. */
  async update(id: number, data: UpdateSwapDto, ctx: ReadScopeContext): Promise<SwapReadView> {
    const existing = await this.findOne(id, ctx);

    if (!isOpenSwapStatus(existing.status)) {
      apiBadRequest(SwapsCodes.invalidTransition);
    }

    if (data.swapperId !== undefined) {
      await requireSwapper(this.prisma, data.swapperId);
    }

    const updated = await this.prisma.db.orm.public.SwapTransaction.where({ id }).update(
      withoutUndefined({ swapperId: data.swapperId, notes: data.notes }),
    );

    if (!updated) {
      throw new NotFoundException(`Swap transaction with id ${id} not found`);
    }

    return this.findOne(id, ctx);
  }
}
