import { Injectable, NotFoundException } from '@nestjs/common';
import { apiBadRequest } from '../errors/api-error.js';
import { SwapsCodes } from '../errors/codes.js';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { denyOrNotFoundForScopedRead, swapReadScope } from '../auth/read-scope.js';
import { asNumeric, isUniqueViolation, withoutUndefined } from '../prisma/errors.js';
import type { PaymentStatus, SwapStatus, SwapTransaction } from '../prisma/types.js';
import { PrismaService } from '../prisma.service.js';
import { buildSwapReadQuery } from './swap-read.query.js';
import { toSwapReadView, type SwapReadView } from './swap-read-view.js';
import { toSwapOperateView, type SwapOperateView } from './swap-operate-view.js';
import { CreateSwapDto } from './create-swap.dto.js';
import { recordBatteryReading } from './record-battery-reading.js';
import { requireSwapper } from './require-swapper.js';
import { statusTimestampsForTransition } from './swap-status-timestamps.js';
import { UpdateSwapDto } from './update-swap.dto.js';

const swapStatusMap = {
  initiated: 'initiated',
  assigned: 'assigned',
  collected: 'collected',
  installed: 'installed',
  completed: 'completed',
  failed: 'failed',
  cancelled: 'cancelled',
  reversed: 'reversed',
} as const satisfies Record<string, SwapStatus>;

const paymentStatusMap = {
  pending: 'pending',
  captured: 'captured',
  failed: 'failed',
  reversed: 'reversed',
} as const satisfies Record<string, PaymentStatus>;

@Injectable()
export class SwapsService {
  constructor(private readonly prisma: PrismaService) {}

  private swapReadQuery() {
    return buildSwapReadQuery(this.prisma.db);
  }

  async findAll(ctx: ReadScopeContext): Promise<SwapReadView[]> {
    const scope = swapReadScope(ctx);
    const ordered = this.swapReadQuery().orderBy((swap) => swap.createdAt.desc());

    const rows =
      scope.mode === 'unrestricted'
        ? await ordered.all()
        : scope.mode === 'rider'
          ? await ordered.where({ userId: scope.userId }).all()
          : await ordered.where({ stationId: scope.stationId }).all();

    return rows.map((row) => toSwapReadView(row));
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

  async create(data: CreateSwapDto): Promise<SwapReadView> {
    const status = data.status ? swapStatusMap[data.status as keyof typeof swapStatusMap] : 'initiated';
    const paymentStatus = data.paymentStatus
      ? paymentStatusMap[data.paymentStatus as keyof typeof paymentStatusMap]
      : 'pending';

    if (!status || !paymentStatus) {
      apiBadRequest(SwapsCodes.invalidSwapOrPaymentStatus);
    }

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
          oldBatteryId: data.oldBatteryId,
          newBatteryId: data.newBatteryId,
          status,
          paymentStatus,
          fee: asNumeric(data.fee ?? 0),
          walletBalanceAfter: asNumeric(data.walletBalanceAfter ?? 0),
          paymentReference: data.paymentReference,
          notes: data.notes,
          ...statusTimestampsForTransition(status),
        });

        await recordBatteryReading(tx, created.id, data.oldBatteryId, 'in');
        await recordBatteryReading(tx, created.id, data.newBatteryId, 'out');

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

  async update(id: number, data: UpdateSwapDto, ctx: ReadScopeContext): Promise<SwapReadView> {
    await this.findOne(id, ctx);

    const status = data.status ? swapStatusMap[data.status as keyof typeof swapStatusMap] : undefined;
    const paymentStatus = data.paymentStatus
      ? paymentStatusMap[data.paymentStatus as keyof typeof paymentStatusMap]
      : undefined;

    if (data.status && !status) {
      apiBadRequest(SwapsCodes.invalidSwapStatus);
    }

    if (data.paymentStatus && !paymentStatus) {
      apiBadRequest(SwapsCodes.invalidPaymentStatus);
    }

    if (data.swapperId !== undefined) {
      await requireSwapper(this.prisma, data.swapperId);
    }

    try {
      const swap = await this.prisma.db.transaction(async (tx) => {
        const updated = await tx.orm.public.SwapTransaction.where({ id }).update(
            withoutUndefined({
              userId: data.userId,
              bikeId: data.bikeId,
              stationId: data.stationId,
              cardId: data.cardId,
              swapperId: data.swapperId,
              oldBatteryId: data.oldBatteryId,
              newBatteryId: data.newBatteryId,
              status,
              paymentStatus,
              fee: data.fee === undefined ? undefined : asNumeric(data.fee),
              walletBalanceAfter:
                data.walletBalanceAfter === undefined ? undefined : asNumeric(data.walletBalanceAfter),
              paymentReference: data.paymentReference,
              notes: data.notes,
              ...(status ? statusTimestampsForTransition(status) : {}),
            }),
          );

        if (!updated) {
          return null;
        }

        if (data.oldBatteryId !== undefined) {
          await recordBatteryReading(tx, id, data.oldBatteryId, 'in');
        }

        if (data.newBatteryId !== undefined) {
          await recordBatteryReading(tx, id, data.newBatteryId, 'out');
        }

        const row = await buildSwapReadQuery(tx).first({ id });
        return row ? toSwapReadView(row) : null;
      });

      if (!swap) {
        throw new NotFoundException(`Swap transaction with id ${id} not found`);
      }

      return swap;
    } catch (error) {
      if (isUniqueViolation(error)) {
        apiBadRequest(SwapsCodes.updateFailed);
      }

      throw error;
    }
  }

  async remove(id: number, ctx: ReadScopeContext): Promise<SwapOperateView> {
    await this.findOne(id, ctx);

    const swap = await this.prisma.db.orm.public.SwapTransaction.where({ id }).delete();

    if (!swap) {
      throw new NotFoundException(`Swap transaction with id ${id} not found`);
    }

    return toSwapOperateView(swap);
  }
}
