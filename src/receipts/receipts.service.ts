import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { param } from '@prisma/orm-postgres/relational-core/expression';
import { apiBadRequest } from '../errors/api-error.js';
import { ReceiptCodes } from '../errors/codes.js';
import { LedgerService } from '../ledger/ledger.service.js';
import { fromCents, toCents } from '../ledger/money.js';
import { asNumeric } from '../prisma/errors.js';
import type { AgentTopUpReceipt, Wallet } from '../prisma/types.js';
import { PrismaService } from '../prisma.service.js';
import { INT4, rangeParams } from '../reconciliation/range-params.js';
import type { ReconciliationRangeQueryDto } from '../reconciliation/reconciliation-range.dto.js';
import {
  formatCommissionRate,
  quoteAgentCommission,
  readAgentCommissionConfig,
  type AgentCommissionConfig,
} from './agent-commission.js';
import { parseReceiptLocale, readReceiptDefaultLocale } from './receipt-config.js';
import { allocateReceiptNumberInTx } from './receipt-sequence.js';
import { buildTopUpReceiptDocument, reprintTopUpReceiptDocument } from './top-up-receipt.builder.js';
import { quoteTopUp } from './top-up-pricing.js';
import {
  parseReceiptDocument,
  serializeReceiptDocument,
  type AgentTopUpCommission,
  type AgentTopUpReceiptDocument,
  type AgentTopUpResponse,
} from './top-up-receipt.types.js';

function isRiderWallet(wallet: Wallet): boolean {
  return wallet.userId != null && wallet.ownerId == null && wallet.agentId == null;
}

function isOwnerWallet(wallet: Wallet): boolean {
  return wallet.ownerId != null && wallet.userId == null && wallet.agentId == null;
}

/** One top-up receipt in a list, newest first. */
export type AgentReceiptRow = {
  receiptNumber: string;
  createdAt: string;
  customerKind: 'rider' | 'owner';
  customerName: string;
  cashCollected: number;
  /** The commission rate this top-up was paid at. */
  rateBps: number;
  commission: number;
};

/** Who is reading a receipt: the agent who issued it, or back office (any agent's). */
export type ReceiptViewer = { actorUserId: number } | { backOffice: true };

export type RiderTopUpParams = {
  actorUserId: number;
  agentId: number;
  agentName: string;
  /** Printed under the agent's name; `null` or absent leaves the line out. */
  agentPhone?: string | null;
  agentWalletId: number;
  targetWalletId: number;
  /** Wallet credit. A discount code lowers the cash the agent collects, not the credit. */
  amount: number;
  discountCode?: string;
  note?: string;
  idempotencyKey?: string;
  locale?: string;
};

@Injectable()
export class ReceiptsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
  ) {}

  /** Keys are namespaced per agent so one agent can never replay (or read) another agent's top-up. */
  private scopeKey(actorUserId: number, key: string | undefined): string | undefined {
    const trimmed = key?.trim();
    return trimmed ? `${actorUserId}:${trimmed}` : undefined;
  }

  async findByIdempotencyKey(
    scopedKey: string,
    expected: { targetWalletId: number; walletCredit: number },
  ): Promise<AgentTopUpResponse | null> {
    const transaction = await this.prisma.db.orm.public.LedgerTransaction.include('lines').first({
      idempotencyKey: scopedKey,
    });
    if (!transaction) {
      return null;
    }

    const credit = transaction.lines.find((line) => line.direction === 'credit');
    if (
      transaction.walletId !== expected.targetWalletId ||
      credit == null ||
      toCents(credit.amount) !== toCents(expected.walletCredit)
    ) {
      throw new ConflictException('Idempotency key was already used for a different top-up');
    }

    const receipt = await this.prisma.db.orm.public.AgentTopUpReceipt.first({
      ledgerTransactionId: transaction.id,
    });

    return {
      transaction,
      receipt: receipt ? parseReceiptDocument(receipt.document) : null,
      commission: receipt ? await this.postedCommission(receipt, transaction.id) : null,
    };
  }

  /** The commission already posted for a top-up (found by its `agent-commission:<txId>` key). */
  private async postedCommission(
    receipt: AgentTopUpReceipt,
    topUpTransactionId: number,
  ): Promise<AgentTopUpCommission | null> {
    const posted = await this.prisma.db.orm.public.LedgerTransaction.include('lines').first({
      idempotencyKey: LedgerService.agentCommissionIdempotencyKey(topUpTransactionId),
    });
    const credit = posted?.lines.find((line) => line.direction === 'credit');
    if (!posted || !credit) {
      return null;
    }
    return {
      amount: Number(credit.amount),
      rateBps: receipt.commissionRateBps,
      currency: receipt.currency,
      ledgerTransactionId: posted.id,
    };
  }

  async topUpWithReceipt(params: RiderTopUpParams): Promise<AgentTopUpResponse> {
    // Read first: a misconfigured commission fails the request before any money moves.
    const commissionConfig = readAgentCommissionConfig();
    const scopedKey = this.scopeKey(params.actorUserId, params.idempotencyKey);
    const quote = quoteTopUp(params.amount, params.discountCode);

    const replay = async () =>
      scopedKey
        ? this.findByIdempotencyKey(scopedKey, {
            targetWalletId: params.targetWalletId,
            walletCredit: quote.walletCredit,
          })
        : null;

    const existing = await replay();
    if (existing) {
      return existing;
    }

    try {
      return await this.issueTopUp(params, quote, scopedKey, commissionConfig);
    } catch (error) {
      // Two concurrent requests with the same key: the loser hits the unique index — return the winner's result.
      if (scopedKey && error instanceof ConflictException) {
        const raced = await replay();
        if (raced) {
          return raced;
        }
      }
      throw error;
    }
  }

  private async issueTopUp(
    params: RiderTopUpParams,
    quote: ReturnType<typeof quoteTopUp>,
    idempotencyKey: string | undefined,
    commissionConfig: AgentCommissionConfig,
  ): Promise<AgentTopUpResponse> {
    const locale = parseReceiptLocale(params.locale, readReceiptDefaultLocale());

    const target = await this.prisma.db.orm.public.Wallet.first({ id: params.targetWalletId });
    if (!target) {
      throw new NotFoundException(`Wallet ${params.targetWalletId} not found`);
    }
    if (!isRiderWallet(target) && !isOwnerWallet(target)) {
      apiBadRequest(ReceiptCodes.riderWalletRequired);
    }

    const issuedAt = new Date();

    return this.prisma.db.transaction(async (tx) => {
      const holder = isRiderWallet(target)
        ? await tx.orm.public.User.first({ id: target.userId! }).then((rider) => {
            if (!rider) {
              throw new NotFoundException(`Rider user ${target.userId} not found`);
            }
            return {
              rider: {
                userId: rider.id,
                name: `${rider.firstName} ${rider.lastName}`.trim(),
                phone: rider.phone,
              },
            };
          })
        : await tx.orm.public.Owner.first({ id: target.ownerId! }).then((owner) => {
            if (!owner) {
              throw new NotFoundException(`Owner ${target.ownerId} not found`);
            }
            return { owner: { ownerId: owner.id, name: owner.name, phone: owner.phone } };
          });

      const receiptNumber = await allocateReceiptNumberInTx(tx, issuedAt);

      const transaction = await this.ledger.transferAgentFloatInTx(tx, {
        agentWalletId: params.agentWalletId,
        targetWalletId: params.targetWalletId,
        amount: quote.walletCredit,
        promoDiscount: quote.discountAmount,
        externalReference: receiptNumber,
        idempotencyKey,
        actorUserId: params.actorUserId,
        description: params.note,
      });

      // The agent earns commission on the float they gave out (cash collected), never on a
      // company-funded discount. Posted in this same DB transaction, so both land or neither does.
      const commissionQuote = quoteAgentCommission(quote.cashCollected, commissionConfig);
      const commissionTransaction =
        commissionQuote.amount > 0
          ? await this.ledger.creditAgentCommissionInTx(tx, {
              agentWalletId: params.agentWalletId,
              topUpTransactionId: transaction.id,
              amount: commissionQuote.amount,
              actorUserId: params.actorUserId,
              description: `Commission ${formatCommissionRate(commissionQuote.rateBps)} on ${receiptNumber}`,
            })
          : null;

      // Our row lock is held until commit, so this is exact: before = after - credit.
      const updatedWallet = await tx.orm.public.Wallet.first({ id: target.id });
      const balanceAfter = Number(updatedWallet?.balance ?? 0);
      const balanceBefore = (toCents(balanceAfter) - toCents(quote.walletCredit)) / 100;

      const document = buildTopUpReceiptDocument({
        receiptNumber,
        issuedAt: transaction.createdAt ?? issuedAt,
        locale,
        agent: { id: params.agentId, name: params.agentName, phone: params.agentPhone },
        ...holder,
        wallet: {
          id: target.id,
          currency: target.currency,
          balanceBefore,
          balanceAfter,
        },
        quote,
        ledgerTransactionId: transaction.id,
        ledgerReference: transaction.reference,
      });

      await tx.orm.public.AgentTopUpReceipt.create({
        receiptNumber,
        ledgerTransactionId: transaction.id,
        idempotencyKey,
        agentId: params.agentId,
        actorUserId: params.actorUserId,
        riderUserId: 'rider' in holder ? holder.rider.userId : null,
        ownerId: 'owner' in holder ? holder.owner.ownerId : null,
        walletId: target.id,
        currency: target.currency,
        cashCollected: asNumeric(quote.cashCollected),
        discountAmount: asNumeric(quote.discountAmount),
        taxAmount: asNumeric(quote.taxAmount),
        walletCredit: asNumeric(quote.walletCredit),
        balanceBefore: asNumeric(balanceBefore),
        balanceAfter: asNumeric(balanceAfter),
        taxRateBps: quote.taxRateBps,
        discountCode: quote.discountCode,
        pricingVersion: quote.pricingVersion,
        locale,
        commissionRateBps: commissionQuote.rateBps,
        commissionAmount: asNumeric(commissionQuote.amount),
        document: serializeReceiptDocument(document),
      });

      return {
        transaction,
        receipt: document,
        commission: commissionTransaction
          ? {
              amount: commissionQuote.amount,
              rateBps: commissionQuote.rateBps,
              currency: target.currency,
              ledgerTransactionId: commissionTransaction.id,
            }
          : null,
      };
    });
  }

  async getReceiptForReprint(
    receiptNumber: string,
    actorUserId: number,
    isAdminBypass: boolean,
  ): Promise<AgentTopUpReceiptDocument> {
    const row = await this.prisma.db.orm.public.AgentTopUpReceipt.first({ receiptNumber });
    if (!row) {
      throw new NotFoundException('Receipt not found');
    }

    if (!isAdminBypass && row.actorUserId !== actorUserId) {
      apiBadRequest(ReceiptCodes.receiptAccessDenied);
    }

    await this.prisma.db.orm.public.AgentTopUpReceipt.where({ id: row.id }).update({
      reprintCount: row.reprintCount + 1,
    });

    return reprintTopUpReceiptDocument(parseReceiptDocument(row.document), new Date());
  }

  /** The receipt as issued, for display. Unlike a reprint, reading it leaves `reprintCount` alone. */
  async viewReceipt(receiptNumber: string, viewer: ReceiptViewer): Promise<AgentTopUpReceiptDocument> {
    const row = await this.prisma.db.orm.public.AgentTopUpReceipt.first({ receiptNumber });
    if (!row) {
      throw new NotFoundException('Receipt not found');
    }
    if ('actorUserId' in viewer && row.actorUserId !== viewer.actorUserId) {
      apiBadRequest(ReceiptCodes.receiptAccessDenied);
    }
    return parseReceiptDocument(row.document);
  }

  /**
   * One agent's top-up receipts in `[from, to)`, newest first: at most `limit` rows, and `truncated`
   * when there are more. Customer names come from the live rows, so an erased account shows its placeholder name.
   */
  async listAgentReceiptRows(
    agentId: number,
    range: ReconciliationRangeQueryDto,
    limit: number,
  ): Promise<{ rows: AgentReceiptRow[]; truncated: boolean }> {
    const db = this.prisma.db;
    const { from, to } = rangeParams(range);
    const rows = await db.query(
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
         WHERE r."agentId" = ${param(agentId, INT4)}
           AND r."createdAt" >= ${from}
           AND r."createdAt" < ${to}
         ORDER BY r."id" DESC
         LIMIT ${param(limit + 1, INT4)}`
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
    );

    return {
      rows: rows.slice(0, limit).map((row) => ({
        receiptNumber: row.receiptNumber,
        createdAt: row.createdAt.toISOString(),
        customerKind: row.customerKind === 'owner' ? 'owner' : 'rider',
        customerName: row.customerName,
        cashCollected: fromCents(toCents(row.cashCollected)),
        rateBps: row.rateBps,
        commission: fromCents(toCents(row.commission)),
      })),
      truncated: rows.length > limit,
    };
  }

  async listMyReceipts(actorUserId: number, limit = 50): Promise<AgentTopUpReceipt[]> {
    return this.prisma.db.orm.public.AgentTopUpReceipt.where({ actorUserId })
      .orderBy((row) => row.id.desc())
      .limit(limit)
      .all();
  }
}
