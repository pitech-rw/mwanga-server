import { HttpStatus, Injectable } from '@nestjs/common';
import { param } from '@prisma/orm-postgres/relational-core/expression';
import { apiError } from '../errors/api-error.js';
import { LookupCodes } from '../errors/codes.js';
import { LEDGER_REFERENCE_PREFIX } from '../ledger/ledger-reference.js';
import type { LedgerTransactionWithLines } from '../ledger/ledger.types.js';
import { fromCents, toCents } from '../ledger/money.js';
import type { AgentTopUpReceipt, LedgerTransaction, Sale, SalePayment, User } from '../prisma/types.js';
import { PrismaService } from '../prisma.service.js';
import { INT4 } from '../reconciliation/range-params.js';
import type {
  LedgerLookup,
  LookupLedgerEntry,
  LookupMatchedBy,
  LookupPerson,
  LookupWalletHolder,
  SaleLookup,
  TopUpLookup,
  TransactionLookupResult,
  WalletActivityRow,
} from './transaction-lookup.types.js';

/** Later wallet entries shown under a top-up. */
export const WALLET_ACTIVITY_LIMIT = 10;

/**
 * The spellings to try for what support typed: as typed, then upper-cased (receipt and sale
 * numbers are upper case). A ledger reference keeps its lower-case `ltx_` with an upper-case body.
 */
export function lookupCandidates(q: string): string[] {
  const typed = q.trim();
  if (!typed) {
    return [];
  }
  const normalized = typed.toLowerCase().startsWith(LEDGER_REFERENCE_PREFIX)
    ? `${LEDGER_REFERENCE_PREFIX}${typed.slice(LEDGER_REFERENCE_PREFIX.length).toUpperCase()}`
    : typed.toUpperCase();
  return normalized === typed ? [typed] : [typed, normalized];
}

const money = (value: unknown) => fromCents(toCents(value as string | number));

function userName(user: Pick<User, 'firstName' | 'lastName' | 'username'>): string {
  return `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() || user.username;
}

/** Support's search: a receipt, sale, ledger or payment reference -> what happened. Read-only. */
@Injectable()
export class TransactionLookupService {
  constructor(private readonly prisma: PrismaService) {}

  private get orm() {
    return this.prisma.db.orm.public;
  }

  async lookup(q: string): Promise<TransactionLookupResult> {
    const candidates = lookupCandidates(q);

    // Every searched field is unique, so the first hit is the only one.
    for (const receiptNumber of candidates) {
      const receipt = await this.orm.AgentTopUpReceipt.first({ receiptNumber });
      if (receipt) {
        return { kind: 'topUp', matchedBy: 'receiptNumber', topUp: await this.topUp(receipt) };
      }
    }
    for (const saleNumber of candidates) {
      const sale = await this.orm.Sale.first({ saleNumber });
      if (sale) {
        return { kind: 'sale', matchedBy: 'saleNumber', sale: await this.sale(sale, null) };
      }
    }
    for (const reference of candidates) {
      const tx = await this.orm.LedgerTransaction.include('lines').first({ reference });
      if (tx) {
        return this.fromLedger(tx, 'ledgerReference');
      }
    }
    for (const externalReference of candidates) {
      const tx = await this.orm.LedgerTransaction.include('lines').first({ externalReference });
      if (tx) {
        return this.fromLedger(tx, 'externalReference');
      }
    }

    apiError(LookupCodes.notFound, { status: HttpStatus.NOT_FOUND, params: { q: q.trim() } });
  }

  /** A ledger hit shows as the document it belongs to when there is one. */
  private async fromLedger(tx: LedgerTransactionWithLines, matchedBy: LookupMatchedBy): Promise<TransactionLookupResult> {
    if (tx.kind === 'agent_topup') {
      const receipt = await this.orm.AgentTopUpReceipt.first({ ledgerTransactionId: tx.id });
      if (receipt) {
        return { kind: 'topUp', matchedBy, topUp: await this.topUp(receipt, tx) };
      }
    }
    if (tx.kind === 'bike_sale_payment' || tx.kind === 'bike_sale_refund') {
      const payment = await this.orm.SalePayment.first({ ledgerTransactionId: tx.id });
      const sale = payment ? await this.orm.Sale.first({ id: payment.saleId }) : null;
      if (payment && sale) {
        return { kind: 'sale', matchedBy, sale: await this.sale(sale, { payment, tx }) };
      }
    }
    return { kind: 'ledger', matchedBy, ledger: await this.ledger(tx) };
  }

  private async topUp(receipt: AgentTopUpReceipt, loaded?: LedgerTransactionWithLines): Promise<TopUpLookup> {
    const tx = loaded ?? (await this.orm.LedgerTransaction.include('lines').first({ id: receipt.ledgerTransactionId }))!;
    const [agent, rider, owner, wallet, transaction, walletActivityAfter] = await Promise.all([
      this.orm.Agent.first({ id: receipt.agentId }),
      receipt.riderUserId != null ? this.orm.User.first({ id: receipt.riderUserId }) : null,
      receipt.ownerId != null ? this.orm.Owner.first({ id: receipt.ownerId }) : null,
      this.orm.Wallet.first({ id: receipt.walletId }),
      this.entry(tx),
      this.walletActivityAfter(receipt.walletId, tx.id),
    ]);

    // Names come from the live rows, so an erased account shows its placeholder, not the old name.
    const customer: TopUpLookup['customer'] = owner
      ? { kind: 'owner', id: owner.id, name: owner.name, phone: owner.phone ?? null }
      : {
          kind: 'rider',
          id: receipt.riderUserId ?? 0,
          name: rider ? userName(rider) : '',
          phone: rider?.phone ?? null,
        };

    return {
      receiptNumber: receipt.receiptNumber,
      issuedAt: receipt.createdAt.toISOString(),
      reprintCount: receipt.reprintCount,
      currency: receipt.currency,
      amounts: {
        cashCollected: money(receipt.cashCollected),
        discountAmount: money(receipt.discountAmount),
        discountCode: receipt.discountCode ?? null,
        taxAmount: money(receipt.taxAmount),
        walletCredit: money(receipt.walletCredit),
        commissionAmount: money(receipt.commissionAmount),
        commissionRateBps: receipt.commissionRateBps,
      },
      agent: {
        id: receipt.agentId,
        name: agent?.name ?? '',
        phone: agent?.phone ?? null,
        status: agent?.status ?? 'unknown',
      },
      customer,
      wallet: {
        id: receipt.walletId,
        balanceBefore: money(receipt.balanceBefore),
        balanceAfter: money(receipt.balanceAfter),
        currentBalance: wallet ? money(wallet.balance) : 0,
      },
      transaction,
      walletActivityAfter,
    };
  }

  private async sale(
    sale: Sale,
    matched: { payment: SalePayment; tx: LedgerTransaction } | null,
  ): Promise<SaleLookup> {
    const owner = await this.orm.Owner.first({ id: sale.ownerId });
    return {
      id: sale.id,
      saleNumber: sale.saleNumber,
      status: sale.status,
      currency: sale.currency,
      totalPrice: money(sale.totalPrice),
      amountPaid: money(sale.amountPaid),
      owner: owner ? { id: owner.id, name: owner.name, phone: owner.phone ?? null } : null,
      payment: matched
        ? {
            kind: matched.payment.kind,
            method: matched.payment.method,
            amount: money(matched.payment.amount),
            reference: matched.payment.reference ?? null,
            ledgerReference: matched.tx.reference,
            createdAt: matched.payment.createdAt.toISOString(),
          }
        : null,
    };
  }

  private async ledger(tx: LedgerTransactionWithLines): Promise<LedgerLookup> {
    const walletIds = [...new Set(tx.lines.flatMap((line) => (line.walletId != null ? [line.walletId] : [])))];
    const [transaction, wallets, swap] = await Promise.all([
      this.entry(tx),
      Promise.all(walletIds.map((walletId) => this.walletHolder(walletId))),
      tx.swapTransactionId != null ? this.swap(tx.swapTransactionId) : null,
    ]);
    return { transaction, wallets, swap };
  }

  private async entry(tx: LedgerTransactionWithLines): Promise<LookupLedgerEntry> {
    const [reverses, reversedBy] = await Promise.all([
      tx.reversesTransactionId != null ? this.orm.LedgerTransaction.first({ id: tx.reversesTransactionId }) : null,
      this.orm.LedgerTransaction.first({ reversesTransactionId: tx.id }),
    ]);
    return {
      id: tx.id,
      reference: tx.reference,
      kind: tx.kind,
      createdAt: tx.createdAt.toISOString(),
      externalReference: tx.externalReference ?? null,
      description: tx.description ?? null,
      fundingMethod: tx.fundingMethod ?? null,
      payerPhone: tx.payerPhone ?? null,
      reversesTransactionId: tx.reversesTransactionId ?? null,
      reverses: reverses?.reference ?? null,
      reversedBy: reversedBy?.reference ?? null,
      lines: tx.lines
        .slice()
        .sort((a, b) => a.id - b.id)
        .map((line) => ({
          direction: line.direction,
          amount: money(line.amount),
          walletId: line.walletId ?? null,
          companyAccountId: line.companyAccountId ?? null,
          revenueAccountId: line.revenueAccountId ?? null,
        })),
    };
  }

  /** The entries posted to `walletId` after `afterTransactionId`, oldest first, net for the wallet. */
  private async walletActivityAfter(
    walletId: number,
    afterTransactionId: number,
  ): Promise<TopUpLookup['walletActivityAfter']> {
    const db = this.prisma.db;
    const rows = await db.query(
      db.raw.sql`
        SELECT t."reference" AS "reference",
               t."kind" AS "kind",
               t."createdAt" AS "createdAt",
               COALESCE(t."description", '') AS "description",
               SUM(CASE WHEN l."direction" = 'credit' THEN l."amount" ELSE -l."amount" END) AS "amount"
          FROM "public"."LedgerLine" l
          JOIN "public"."LedgerTransaction" t ON t."id" = l."transactionId"
         WHERE l."walletId" = ${param(walletId, INT4)}
           AND t."id" > ${param(afterTransactionId, INT4)}
         GROUP BY t."id"
         ORDER BY t."id" ASC
         LIMIT ${param(WALLET_ACTIVITY_LIMIT + 1, INT4)}`
        .returnsRow({
          reference: 'pg/text@1',
          kind: 'pg/text@1',
          createdAt: 'pg/timestamptz-date@1',
          description: 'pg/text@1',
          amount: 'pg/numeric@1',
        })
        .build(),
    );
    return {
      rows: rows.slice(0, WALLET_ACTIVITY_LIMIT).map(
        (row): WalletActivityRow => ({
          reference: row.reference,
          kind: row.kind as WalletActivityRow['kind'],
          createdAt: row.createdAt.toISOString(),
          description: row.description || null,
          amount: money(row.amount),
        }),
      ),
      truncated: rows.length > WALLET_ACTIVITY_LIMIT,
    };
  }

  private async walletHolder(walletId: number): Promise<LookupWalletHolder> {
    const wallet = await this.orm.Wallet.first({ id: walletId });
    if (wallet?.agentId != null) {
      const agent = await this.orm.Agent.first({ id: wallet.agentId });
      return { walletId, kind: 'agent', holderId: wallet.agentId, name: agent?.name ?? null };
    }
    if (wallet?.ownerId != null) {
      const owner = await this.orm.Owner.first({ id: wallet.ownerId });
      return { walletId, kind: 'owner', holderId: wallet.ownerId, name: owner?.name ?? null };
    }
    if (wallet?.userId != null) {
      const user = await this.orm.User.first({ id: wallet.userId });
      return { walletId, kind: 'rider', holderId: wallet.userId, name: user ? userName(user) : null };
    }
    return { walletId, kind: null, holderId: null, name: null };
  }

  private async swap(swapId: number): Promise<LedgerLookup['swap']> {
    const swap = await this.orm.SwapTransaction.first({ id: swapId });
    if (!swap) {
      return null;
    }
    const [station, rider] = await Promise.all([
      this.orm.Station.first({ id: swap.stationId }),
      this.orm.User.first({ id: swap.userId }),
    ]);
    const riderView: LookupPerson | null = rider ? { id: rider.id, name: userName(rider), phone: rider.phone ?? null } : null;
    return {
      id: swap.id,
      status: swap.status,
      paymentStatus: swap.paymentStatus,
      fee: money(swap.fee),
      createdAt: swap.createdAt.toISOString(),
      station: station ? { id: station.id, code: station.code, name: station.name } : null,
      rider: riderView,
    };
  }
}
