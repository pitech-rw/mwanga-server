import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { denyOrNotFoundForScopedRead, saleReadScope } from '../auth/read-scope.js';
import { DEFAULT_CURRENCY } from '../config/default-currency.js';
import { apiBadRequest } from '../errors/api-error.js';
import { SalesCodes } from '../errors/codes.js';
import { assertRiderBelongsToOwner } from '../fleet/fleet-rules.js';
import { resolveFleetOwnerId } from '../fleet/resolve-fleet.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { LedgerService, type LedgerTx } from '../ledger/ledger.service.js';
import { centsToNumeric, hasAtMostTwoDecimals, toCents } from '../ledger/money.js';
import { listPage, mapPage, pageRows, type Page, type PageRequest } from '../pagination/pagination.js';
import { isUniqueViolation, withoutUndefined } from '../prisma/errors.js';
import type { Sale } from '../prisma/types.js';
import { PrismaService } from '../prisma.service.js';
import { allocateReceiptNumberInTx, SALE_NUMBER_SEQUENCE } from '../receipts/receipt-sequence.js';
import { assertUserActiveForAssignment } from '../users/assert-user-active.js';
import type {
  CancelSaleDto,
  CreateSaleDto,
  HandoverSaleDto,
  ListSalesQueryDto,
  RecordSalePaymentDto,
  UpdateSaleDto,
} from './sale.dtos.js';
import { toSaleDetailView, toSaleListView, type SaleDetailView, type SaleListView } from './sale-read-view.js';
import { SALE_ACCEPTS_PAYMENTS, assertSaleTransition } from './sale-state.js';
import { handoverRequiredCents, normalizeSaleTerms, type SaleTermsInput } from './sale-terms.js';

type Db = PrismaService['db'];

/** Client idempotency keys are scoped to the caller so two users cannot collide. */
function scopedKey(actorUserId: number, key: string | undefined): string | undefined {
  return key ? `${actorUserId}:${key}` : undefined;
}

@Injectable()
export class SalesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly inventory: InventoryService,
  ) {}

  private saleQuery(client: Db | LedgerTx = this.prisma.db) {
    return client.orm.public.Sale.include('owner', (owner) =>
      owner.select('id', 'name', 'phone', 'email', 'userId', 'isRider', 'status'),
    )
      .include('bike', (bike) => bike.select('id', 'plateNumber', 'serialNumber', 'chassisNumber', 'model', 'status'))
      .include('salesManager', (user) => user.select('id', 'username', 'firstName', 'lastName'))
      .include('rider', (user) => user.select('id', 'username', 'firstName', 'lastName', 'type'))
      .include('payments');
  }

  /** Owner portal users only see sales made to their own fleet. */
  private async scopedOwnerId(ctx: ReadScopeContext): Promise<number | null> {
    const scope = saleReadScope(ctx);
    if (scope.mode === 'unrestricted') {
      return null;
    }
    return resolveFleetOwnerId(this.prisma, scope.userId, 'owner');
  }

  async findAll(
    ctx: ReadScopeContext,
    query: ListSalesQueryDto,
    page: PageRequest | null,
  ): Promise<Page<SaleListView>> {
    const scopedOwnerId = await this.scopedOwnerId(ctx);
    const filter = withoutUndefined({
      status: query.status,
      ownerId: scopedOwnerId ?? query.ownerId,
      salesManagerId: query.salesManagerId,
      bikeId: query.bikeId,
    });
    const now = new Date();

    if (query.overdue) {
      // Arrears are derived from the schedule, not stored, so this filter runs in memory over
      // handed-over sales only (the set that can be in arrears).
      const delivered = await this.saleQuery()
        .where({ ...filter, status: 'delivered' })
        .all();
      const overdue = delivered
        .map((row) => toSaleListView(row, now))
        .filter((view) => toCents(view.arrears.overdueAmount) > 0);
      return pageRows(overdue, page);
    }

    return mapPage(await listPage(this.saleQuery().where(filter), page), (row) => toSaleListView(row, now));
  }

  async findOne(id: number, ctx: ReadScopeContext): Promise<SaleDetailView> {
    const scopedOwnerId = await this.scopedOwnerId(ctx);
    const row = await this.saleQuery().first({ id });
    if (!row) {
      throw new NotFoundException(`Sale with id ${id} not found`);
    }
    if (scopedOwnerId != null && row.ownerId !== scopedOwnerId) {
      denyOrNotFoundForScopedRead(ctx, 'not_owner');
    }
    const movements = await this.prisma.db.orm.public.InventoryMovement.where({ saleId: id })
      .orderBy((m) => m.createdAt.asc())
      .all();
    return toSaleDetailView(row, movements, new Date());
  }

  private async assertBuyer(ownerId: number, riderUserId: number | null | undefined) {
    const owner = await this.prisma.db.orm.public.Owner.first({ id: ownerId });
    if (!owner) {
      apiBadRequest(SalesCodes.ownerNotFound, { params: { ownerId } });
    }
    if (owner.status !== 'active') {
      apiBadRequest(SalesCodes.ownerInactive, { params: { ownerId } });
    }
    if (riderUserId != null) {
      // Accepts a rider of this fleet, or the owner's own portal user (owner who rides).
      await assertRiderBelongsToOwner(this.prisma, riderUserId, ownerId);
      await assertUserActiveForAssignment(this.prisma, riderUserId);
    }
    return owner;
  }

  /** Replays a create retried with the same key; a key reused for a different sale is a conflict. */
  private async replayCreate(key: string, data: CreateSaleDto, ctx: ReadScopeContext) {
    const existing = await this.prisma.db.orm.public.Sale.first({ idempotencyKey: key });
    if (!existing) {
      return null;
    }
    if (existing.bikeId !== data.bikeId || existing.ownerId !== data.ownerId) {
      throw new ConflictException({
        code: SalesCodes.idempotencyKeyReused,
        message: 'This idempotency key was used for a different sale',
      });
    }
    return this.findOne(existing.id, ctx);
  }

  async create(data: CreateSaleDto, ctx: ReadScopeContext): Promise<SaleDetailView> {
    const actorUserId = ctx.user.sub;
    const idempotencyKey = scopedKey(actorUserId, data.idempotencyKey);
    if (idempotencyKey) {
      const replay = await this.replayCreate(idempotencyKey, data, ctx);
      if (replay) {
        return replay;
      }
    }

    const terms = normalizeSaleTerms(data);
    await this.assertBuyer(data.ownerId, data.riderUserId);

    const bike = await this.prisma.db.orm.public.Bike.first({ id: data.bikeId });
    if (!bike) {
      apiBadRequest(SalesCodes.bikeNotFound, { params: { bikeId: data.bikeId } });
    }

    let saleId: number;
    try {
      saleId = await this.prisma.db.transaction(async (tx) => {
        // Locking the stock row serialises two sales racing for the same bike.
        const stock = await tx.orm.public.InventoryItem.where({ bikeId: data.bikeId }).forNoKeyUpdate().first();
        if (!stock) {
          apiBadRequest(SalesCodes.bikeNotInStock, { params: { plateNumber: bike.plateNumber ?? bike.chassisNumber ?? String(bike.id) } });
        }
        const held = await tx.orm.public.Sale.where({ bikeId: data.bikeId, status: 'reserved' }).first();
        if (held) {
          apiBadRequest(SalesCodes.bikeAlreadyHeld, { params: { saleNumber: held.saleNumber } });
        }

        const saleNumber = await allocateReceiptNumberInTx(tx, new Date(), SALE_NUMBER_SEQUENCE);
        const sale = await tx.orm.public.Sale.create({
          saleNumber,
          ownerId: data.ownerId,
          bikeId: data.bikeId,
          salesManagerId: actorUserId,
          riderUserId: data.riderUserId ?? null,
          currency: DEFAULT_CURRENCY,
          ...terms,
          warrantyMonths: data.warrantyMonths ?? null,
          notes: data.notes?.trim() || null,
          amountPaid: '0.00',
          status: 'reserved',
          idempotencyKey,
        });
        return sale.id;
      });
    } catch (error) {
      if (idempotencyKey && isUniqueViolation(error)) {
        const replay = await this.replayCreate(idempotencyKey, data, ctx);
        if (replay) {
          return replay;
        }
      }
      throw error;
    }

    return this.findOne(saleId, ctx);
  }

  async update(id: number, data: UpdateSaleDto, ctx: ReadScopeContext): Promise<SaleDetailView> {
    const sale = await this.prisma.db.orm.public.Sale.first({ id });
    if (!sale) {
      throw new NotFoundException(`Sale with id ${id} not found`);
    }
    if (sale.status !== 'reserved') {
      apiBadRequest(SalesCodes.notEditable, { params: { status: sale.status } });
    }

    const termsTouched =
      data.paymentPlan !== undefined ||
      data.listPrice !== undefined ||
      data.discountAmount !== undefined ||
      data.depositAmount !== undefined ||
      data.instalmentAmount !== undefined ||
      data.instalmentFrequency !== undefined ||
      data.instalmentCount !== undefined ||
      data.firstDueDate !== undefined;

    let terms: ReturnType<typeof normalizeSaleTerms> | undefined;
    if (termsTouched) {
      // Money already taken was taken against these terms; cancel and re-sell to change them.
      if (toCents(sale.amountPaid) > 0) {
        apiBadRequest(SalesCodes.termsLockedAfterPayment);
      }
      const plan = data.paymentPlan ?? sale.paymentPlan;
      const switchingToFull = plan === 'full';
      const merged: SaleTermsInput = {
        paymentPlan: plan,
        listPrice: data.listPrice ?? Number(sale.listPrice),
        discountAmount: data.discountAmount ?? Number(sale.discountAmount),
        // A full plan derives its own deposit and drops instalment fields.
        depositAmount: switchingToFull ? data.depositAmount : (data.depositAmount ?? Number(sale.depositAmount)),
        instalmentAmount: switchingToFull
          ? data.instalmentAmount
          : (data.instalmentAmount ?? (sale.instalmentAmount != null ? Number(sale.instalmentAmount) : null)),
        instalmentFrequency: switchingToFull
          ? data.instalmentFrequency
          : (data.instalmentFrequency ?? sale.instalmentFrequency),
        instalmentCount: switchingToFull ? data.instalmentCount : (data.instalmentCount ?? sale.instalmentCount),
        firstDueDate: switchingToFull ? data.firstDueDate : (data.firstDueDate ?? sale.firstDueDate),
      };
      terms = normalizeSaleTerms(merged);
    }

    if (data.riderUserId !== undefined) {
      await this.assertBuyer(sale.ownerId, data.riderUserId);
    }

    await this.prisma.db.orm.public.Sale.where({ id }).update(
      withoutUndefined({
        ...terms,
        riderUserId: data.riderUserId,
        warrantyMonths: data.warrantyMonths,
        notes: data.notes === undefined ? undefined : data.notes.trim() || null,
      }),
    );

    return this.findOne(id, ctx);
  }

  async recordPayment(id: number, data: RecordSalePaymentDto, ctx: ReadScopeContext): Promise<SaleDetailView> {
    const actorUserId = ctx.user.sub;
    const idempotencyKey = scopedKey(actorUserId, data.idempotencyKey);

    const replay = async () => {
      if (!idempotencyKey) {
        return null;
      }
      const existing = await this.prisma.db.orm.public.SalePayment.first({ idempotencyKey });
      if (!existing) {
        return null;
      }
      if (existing.saleId !== id || toCents(existing.amount) !== toCents(data.amount) || existing.method !== data.method) {
        throw new ConflictException({
          code: SalesCodes.idempotencyKeyReused,
          message: 'This idempotency key was used for a different payment',
        });
      }
      return this.findOne(id, ctx);
    };

    const replayed = await replay();
    if (replayed) {
      return replayed;
    }

    if (!hasAtMostTwoDecimals(data.amount)) {
      apiBadRequest(SalesCodes.amountPrecision);
    }

    try {
      await this.prisma.db.transaction(async (tx) => {
        const sale = await tx.orm.public.Sale.where({ id }).forNoKeyUpdate().first();
        if (!sale) {
          throw new NotFoundException(`Sale with id ${id} not found`);
        }
        if (!SALE_ACCEPTS_PAYMENTS.includes(sale.status)) {
          apiBadRequest(sale.status === 'paid_off' ? SalesCodes.nothingOwed : SalesCodes.closed, {
            params: { status: sale.status },
          });
        }

        const paidCents = toCents(sale.amountPaid);
        const outstandingCents = toCents(sale.totalPrice) - paidCents;
        const amountCents = toCents(data.amount);
        if (outstandingCents <= 0) {
          apiBadRequest(SalesCodes.nothingOwed);
        }
        if (amountCents > outstandingCents) {
          apiBadRequest(SalesCodes.paymentExceedsBalance, {
            params: { outstanding: centsToNumeric(outstandingCents) },
          });
        }

        let walletId: number | undefined;
        if (data.method === 'wallet') {
          const wallet = await tx.orm.public.Wallet.first({ ownerId: sale.ownerId });
          if (!wallet) {
            apiBadRequest(SalesCodes.ownerWalletMissing);
          }
          walletId = wallet.id;
        }

        const ledgerTransaction = await this.ledger.recordSalePaymentInTx(tx, {
          saleId: sale.id,
          saleNumber: sale.saleNumber,
          currency: sale.currency,
          amount: data.amount,
          method: data.method,
          reference: data.reference,
          walletId,
          actorUserId,
          idempotencyKey: idempotencyKey ? `sale-payment:${idempotencyKey}` : undefined,
        });

        await tx.orm.public.SalePayment.create({
          saleId: sale.id,
          kind: 'payment',
          amount: centsToNumeric(amountCents),
          method: data.method,
          reference: data.reference?.trim() || null,
          ledgerTransactionId: ledgerTransaction.id,
          receivedById: actorUserId,
          idempotencyKey,
        });

        const newPaidCents = paidCents + amountCents;
        const paidOff = sale.status === 'delivered' && newPaidCents === toCents(sale.totalPrice);
        if (paidOff) {
          assertSaleTransition(sale.status, 'paid_off');
        }
        await tx.orm.public.Sale.where({ id: sale.id }).update({
          amountPaid: centsToNumeric(newPaidCents),
          ...(paidOff ? { status: 'paid_off' as const, paidOffAt: new Date() } : {}),
        });
      });
    } catch (error) {
      if (idempotencyKey && (isUniqueViolation(error) || error instanceof ConflictException)) {
        const replayedAfterRace = await replay();
        if (replayedAfterRace) {
          return replayedAfterRace;
        }
      }
      throw error;
    }

    return this.findOne(id, ctx);
  }

  /**
   * Handover: the sale's bike leaves warehouse stock for its buyer, with a pack from stock and,
   * optionally, a rider. Only when the plan's handover payment (full price or deposit) is in.
   */
  async handover(id: number, data: HandoverSaleDto, ctx: ReadScopeContext): Promise<SaleDetailView> {
    const sale = await this.prisma.db.orm.public.Sale.first({ id });
    if (!sale) {
      throw new NotFoundException(`Sale with id ${id} not found`);
    }
    assertSaleTransition(sale.status, 'delivered');

    const riderUserId = data.riderUserId !== undefined ? data.riderUserId : sale.riderUserId;
    const owner = await this.assertBuyer(sale.ownerId, riderUserId);
    const actorUserId = ctx.user.sub;

    await this.prisma.db.transaction(async (tx) => {
      const locked = await tx.orm.public.Sale.where({ id }).forNoKeyUpdate().first();
      if (!locked) {
        throw new NotFoundException(`Sale with id ${id} not found`);
      }
      assertSaleTransition(locked.status, 'delivered');

      const paidCents = toCents(locked.amountPaid);
      const requiredCents = handoverRequiredCents(locked);
      if (paidCents < requiredCents) {
        apiBadRequest(SalesCodes.handoverPaymentShort, {
          params: { required: centsToNumeric(requiredCents), paid: centsToNumeric(paidCents) },
        });
      }

      await this.inventory.issueBikeToOwnerInTx(tx, {
        bikeId: locked.bikeId,
        ownerId: locked.ownerId,
        batteryId: data.batteryId,
        userId: riderUserId ?? null,
        actorUserId,
        saleId: locked.id,
      });

      // The buyer rides their own bike: mark them an owner-operator so swaps bill the fleet wallet.
      if (riderUserId != null && riderUserId === owner.userId && !owner.isRider) {
        await tx.orm.public.Owner.where({ id: owner.id }).update({ isRider: true });
      }

      const now = new Date();
      const fullyPaid = paidCents === toCents(locked.totalPrice);
      await tx.orm.public.Sale.where({ id }).update({
        status: fullyPaid ? 'paid_off' : 'delivered',
        handedOverAt: now,
        paidOffAt: fullyPaid ? now : null,
        riderUserId: riderUserId ?? null,
      });
    });

    return this.findOne(id, ctx);
  }

  /** Abandons a sale before handover and releases the bike; optionally refunds every payment. */
  async cancel(id: number, data: CancelSaleDto, ctx: ReadScopeContext): Promise<SaleDetailView> {
    const actorUserId = ctx.user.sub;

    await this.prisma.db.transaction(async (tx) => {
      const sale = await tx.orm.public.Sale.where({ id }).forNoKeyUpdate().first();
      if (!sale) {
        throw new NotFoundException(`Sale with id ${id} not found`);
      }
      assertSaleTransition(sale.status, 'cancelled');

      let amountPaid = centsToNumeric(toCents(sale.amountPaid));
      if (data.refund) {
        await this.refundAllPaymentsInTx(tx, sale, actorUserId, data.reason);
        amountPaid = '0.00';
      }

      await tx.orm.public.Sale.where({ id }).update({
        status: 'cancelled',
        cancelledAt: new Date(),
        cancelReason: data.reason.trim(),
        amountPaid,
      });
    });

    return this.findOne(id, ctx);
  }

  private async refundAllPaymentsInTx(tx: LedgerTx, sale: Sale, actorUserId: number, reason: string) {
    const payments = await tx.orm.public.SalePayment.where({ saleId: sale.id, kind: 'payment' }).all();
    for (const payment of payments) {
      const refund = await this.ledger.refundSalePaymentInTx(tx, {
        paymentLedgerTransactionId: payment.ledgerTransactionId,
        actorUserId,
        reason: `Refund for cancelled sale ${sale.saleNumber}: ${reason.trim()}`,
      });
      await tx.orm.public.SalePayment.create({
        saleId: sale.id,
        kind: 'refund',
        amount: payment.amount,
        method: payment.method,
        reference: `refund-of-${payment.id}`,
        ledgerTransactionId: refund.id,
        receivedById: actorUserId,
      });
    }
  }
}
