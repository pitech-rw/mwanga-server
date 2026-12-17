import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { apiBadRequest } from '../errors/api-error.js';
import { LedgerCodes } from '../errors/codes.js';
import { isUniqueViolation } from '../prisma/errors.js';
import type { LedgerTransaction, SalePaymentMethod, Wallet } from '../prisma/types.js';
import { PrismaService } from '../prisma.service.js';
import { signedDeltaForLine } from './ledger-balance.js';
import { newLedgerReference } from './ledger-reference.js';
import { centsToNumeric, fromCents, hasAtMostTwoDecimals, toCents } from './money.js';
import type { LedgerLineInput, LedgerTransactionWithLines, PostTransactionInput } from './ledger.types.js';
import {
  AGENT_COMMISSION_EXPENSE_ACCOUNT_CODE,
  BIKE_SALES_ACCOUNT_CODE,
  BIKE_SALES_COLLECTIONS_ACCOUNT_CODE,
  COMPANY_FLOAT_SOURCE_REVENUE_CODE,
  DEFAULT_REVENUE_ACCOUNT_CODE,
  FORFEITED_BALANCES_ACCOUNT_CODE,
  PROMO_EXPENSE_ACCOUNT_CODE,
  TAX_PAYABLE_ACCOUNT_CODE,
} from './ledger.types.js';

export type LedgerTx = Parameters<Parameters<PrismaService['db']['transaction']>[0]>[0];

@Injectable()
export class LedgerService {
  constructor(private readonly prisma: PrismaService) {}

  private lineAccountKind(line: LedgerLineInput): 'company' | 'wallet' | 'revenue' {
    const targets = [line.companyAccountId, line.walletId, line.revenueAccountId].filter(
      (id) => id != null,
    );
    if (targets.length !== 1) {
      apiBadRequest(LedgerCodes.lineSingleAccount);
    }
    if (line.companyAccountId != null) {
      return 'company';
    }
    if (line.walletId != null) {
      return 'wallet';
    }
    return 'revenue';
  }

  private validateLines(lines: readonly LedgerLineInput[]) {
    if (lines.length < 2) {
      apiBadRequest(LedgerCodes.minTwoLines);
    }

    let debitCents = 0;
    let creditCents = 0;
    for (const line of lines) {
      if (!(line.amount > 0)) {
        apiBadRequest(LedgerCodes.positiveAmount);
      }
      if (!hasAtMostTwoDecimals(line.amount)) {
        apiBadRequest(LedgerCodes.amountPrecision);
      }
      this.lineAccountKind(line);
      if (line.direction === 'debit') {
        debitCents += toCents(line.amount);
      } else {
        creditCents += toCents(line.amount);
      }
    }

    if (debitCents !== creditCents) {
      apiBadRequest(LedgerCodes.debitCreditMatch);
    }

    const directions = new Set(lines.map((line) => line.direction));
    if (!directions.has('debit') || !directions.has('credit')) {
      apiBadRequest(LedgerCodes.oneDebitOneCredit);
    }
  }

  /**
   * Applies signed deltas to cached balances. Each touched account row is locked
   * (`FOR NO KEY UPDATE`) in a deterministic order before reading, so concurrent
   * postings serialize instead of overwriting each other (lost update).
   */
  private async applyBalanceUpdates(tx: LedgerTx, lines: readonly LedgerLineInput[]): Promise<void> {
    const deltas = new Map<string, { kind: 'company' | 'wallet' | 'revenue'; id: number; cents: number }>();
    for (const line of lines) {
      const kind = this.lineAccountKind(line);
      const id = (line.companyAccountId ?? line.walletId ?? line.revenueAccountId)!;
      const key = `${kind}:${id}`;
      const entry = deltas.get(key) ?? { kind, id, cents: 0 };
      entry.cents += toCents(signedDeltaForLine(kind, line.direction, line.amount));
      deltas.set(key, entry);
    }

    const ordered = [...deltas.values()].sort((a, b) =>
      a.kind === b.kind ? a.id - b.id : a.kind.localeCompare(b.kind),
    );

    for (const { kind, id, cents } of ordered) {
      if (kind === 'company') {
        const account = await tx.orm.public.CompanyAccount.where({ id }).forNoKeyUpdate().first();
        if (!account) {
          throw new NotFoundException(`Company account ${id} not found`);
        }
        const next = toCents(account.balance) + cents;
        if (next < 0) {
          apiBadRequest(LedgerCodes.insufficientCompanyBalance);
        }
        await tx.orm.public.CompanyAccount.where({ id }).update({ balance: centsToNumeric(next) });
      } else if (kind === 'wallet') {
        const wallet = await tx.orm.public.Wallet.where({ id }).forNoKeyUpdate().first();
        if (!wallet) {
          throw new NotFoundException(`Wallet ${id} not found`);
        }
        const next = toCents(wallet.balance) + cents;
        if (next < 0) {
          apiBadRequest(LedgerCodes.insufficientWalletBalance);
        }
        await tx.orm.public.Wallet.where({ id }).update({ balance: centsToNumeric(next) });
      } else {
        const revenue = await tx.orm.public.RevenueAccount.where({ id }).forNoKeyUpdate().first();
        if (!revenue) {
          throw new NotFoundException(`Revenue account ${id} not found`);
        }
        const next = toCents(revenue.balance) + cents;
        await tx.orm.public.RevenueAccount.where({ id }).update({ balance: centsToNumeric(next) });
      }
    }
  }

  async postTransaction(tx: LedgerTx, input: PostTransactionInput): Promise<LedgerTransactionWithLines> {
    this.validateLines(input.lines);

    const debits = input.lines.filter((line) => line.direction === 'debit');
    const credits = input.lines.filter((line) => line.direction === 'credit');

    if (input.kind === 'float_topup') {
      const ok =
        input.lines.length === 2 &&
        debits.some((line) => line.companyAccountId != null) &&
        credits.some((line) => line.walletId != null);
      if (!ok) {
        apiBadRequest(LedgerCodes.floatTopUpAccounts);
      }
      if (input.fundingMethod === 'mobile_money' && !input.payerPhone?.trim()) {
        apiBadRequest(LedgerCodes.floatTopUpPhoneRequired);
      }
      // Every funding method needs its proof: bank/mobile-money transaction id, or the cash receipt number.
      if (!input.externalReference?.trim()) {
        apiBadRequest(LedgerCodes.floatTopUpReferenceRequired);
      }
    }

    if (input.kind === 'agent_topup') {
      // Agent float debit (+ optional company promo-expense debit) -> exactly one target wallet credit.
      const walletDebits = debits.filter((line) => line.walletId != null);
      const otherDebits = debits.filter((line) => line.walletId == null);
      const target = credits.length === 1 ? credits[0] : undefined;
      if (
        walletDebits.length !== 1 ||
        otherDebits.some((line) => line.revenueAccountId == null) ||
        target?.walletId == null ||
        walletDebits[0]!.walletId === target.walletId
      ) {
        apiBadRequest(LedgerCodes.agentTopUpWalletPair);
      }
      if (!input.externalReference?.trim()) {
        apiBadRequest(LedgerCodes.agentTopUpReferenceRequired);
      }
    }

    if (input.kind === 'agent_commission') {
      // Company commission expense -> exactly one (agent float) wallet.
      const ok =
        input.lines.length === 2 &&
        debits.length === 1 &&
        debits[0]!.revenueAccountId != null &&
        credits.length === 1 &&
        credits[0]!.walletId != null;
      if (!ok) {
        apiBadRequest(LedgerCodes.agentCommissionAccounts);
      }
    }

    if (input.kind === 'swap_fee') {
      const ok =
        debits.length === 1 &&
        debits[0]!.walletId != null &&
        credits.length >= 1 &&
        credits.every((line) => line.revenueAccountId != null);
      if (!ok) {
        apiBadRequest(LedgerCodes.swapFeeAccounts);
      }
    }

    if (input.kind === 'swap_refund') {
      const ok =
        credits.length === 1 &&
        credits[0]!.walletId != null &&
        debits.every((line) => line.revenueAccountId != null);
      if (!ok) {
        apiBadRequest(LedgerCodes.swapFeeAccounts);
      }
    }

    if (input.kind === 'bike_sale_payment') {
      // Owner wallet or sales-collections clearing -> bike_sales revenue.
      const ok =
        input.lines.length === 2 &&
        credits.length === 1 &&
        credits[0]!.revenueAccountId != null &&
        debits[0]!.companyAccountId == null;
      if (!ok) {
        apiBadRequest(LedgerCodes.salePaymentAccounts);
      }
    }

    if (input.kind === 'bike_sale_refund') {
      const ok =
        input.lines.length === 2 &&
        debits.length === 1 &&
        debits[0]!.revenueAccountId != null &&
        credits[0]!.companyAccountId == null;
      if (!ok) {
        apiBadRequest(LedgerCodes.salePaymentAccounts);
      }
    }

    // For cash this is the receipt number; unique like any other reference, so a receipt is recorded once.
    const externalReference = input.externalReference?.trim() || undefined;
    const payerPhone =
      input.fundingMethod === 'mobile_money' ? input.payerPhone?.trim() || undefined : undefined;

    let created: LedgerTransaction;
    try {
      created = await tx.orm.public.LedgerTransaction.create({
        kind: input.kind,
        reference: newLedgerReference(),
        externalReference,
        reversesTransactionId: input.reversesTransactionId,
        fundingMethod: input.fundingMethod,
        payerPhone,
        idempotencyKey: input.idempotencyKey,
        actorUserId: input.actorUserId,
        walletId: input.walletId,
        swapTransactionId: input.swapTransactionId,
        description: input.description,
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('A ledger transaction with this reference already exists');
      }
      throw error;
    }

    for (const line of input.lines) {
      await tx.orm.public.LedgerLine.create({
        transactionId: created.id,
        direction: line.direction,
        amount: centsToNumeric(toCents(line.amount)),
        companyAccountId: line.companyAccountId,
        walletId: line.walletId,
        revenueAccountId: line.revenueAccountId,
      });
    }

    await this.applyBalanceUpdates(tx, input.lines);

    const loaded = await tx.orm.public.LedgerTransaction.include('lines').first({ id: created.id });
    if (!loaded) {
      throw new NotFoundException('Ledger transaction was not created');
    }

    return loaded;
  }

  /** Loads a system account (`RevenueAccount` row) by code; created at boot by `SystemLedgerAccountsSeed`. */
  async resolveSystemAccount(tx: LedgerTx, code: string) {
    const account = await tx.orm.public.RevenueAccount.where({ code }).first();
    if (!account) {
      apiBadRequest(LedgerCodes.accountCodeMissing, { params: { code } });
    }
    return account;
  }

  async resolveDefaultRevenueAccount(tx: LedgerTx) {
    return this.resolveSystemAccount(tx, DEFAULT_REVENUE_ACCOUNT_CODE);
  }

  private async walletBalance(tx: LedgerTx, walletId: number): Promise<number> {
    const wallet = await tx.orm.public.Wallet.first({ id: walletId });
    if (!wallet) {
      throw new NotFoundException(`Wallet ${walletId} not found`);
    }
    return Number(wallet.balance);
  }

  /** Company account -> agent float wallet after a verified bank, mobile-money, or cash payment. */
  async creditFloatInTx(
    tx: LedgerTx,
    params: {
      walletId: number;
      companyAccountId: number;
      amount: number;
      externalReference?: string;
      fundingMethod?: PostTransactionInput['fundingMethod'];
      payerPhone?: string;
      actorUserId?: number;
      description?: string;
    },
  ): Promise<LedgerTransactionWithLines> {
    const wallet = await tx.orm.public.Wallet.first({ id: params.walletId });
    if (!wallet) {
      throw new NotFoundException(`Wallet ${params.walletId} not found`);
    }
    if (wallet.agentId == null) {
      apiBadRequest(LedgerCodes.floatTargetMustBeAgent);
    }

    const company = await tx.orm.public.CompanyAccount.first({ id: params.companyAccountId });
    if (!company) {
      throw new NotFoundException(`Company account ${params.companyAccountId} not found`);
    }

    if (wallet.currency !== company.currency) {
      apiBadRequest(LedgerCodes.currencyMismatchWalletCompany);
    }

    if (!(params.amount > 0)) {
      apiBadRequest(LedgerCodes.topUpPositive);
    }

    return this.postTransaction(tx, {
      kind: 'float_topup',
      walletId: wallet.id,
      actorUserId: params.actorUserId,
      externalReference: params.externalReference,
      fundingMethod: params.fundingMethod,
      payerPhone: params.payerPhone,
      description: params.description,
      lines: [
        { direction: 'debit', amount: params.amount, companyAccountId: company.id },
        { direction: 'credit', amount: params.amount, walletId: wallet.id },
      ],
    });
  }

  /** Verified inbound bank deposit -> company account, offset against the bank-deposit clearing account. */
  async creditCompanyFloatInTx(
    tx: LedgerTx,
    params: {
      companyAccountId: number;
      amount: number;
      externalReference: string;
      actorUserId?: number;
      description?: string;
    },
  ): Promise<LedgerTransactionWithLines> {
    if (!(params.amount > 0)) {
      apiBadRequest(LedgerCodes.topUpPositive);
    }
    if (!params.externalReference?.trim()) {
      apiBadRequest(LedgerCodes.companyFloatCreditReferenceRequired);
    }

    const company = await tx.orm.public.CompanyAccount.first({ id: params.companyAccountId });
    if (!company) {
      throw new NotFoundException(`Company account ${params.companyAccountId} not found`);
    }

    const source = await this.resolveSystemAccount(tx, COMPANY_FLOAT_SOURCE_REVENUE_CODE);
    if (company.currency !== source.currency) {
      apiBadRequest(LedgerCodes.currencyMismatchCompanyRevenue);
    }

    return this.postTransaction(tx, {
      kind: 'adjustment',
      actorUserId: params.actorUserId,
      externalReference: params.externalReference,
      description: params.description,
      lines: [
        { direction: 'debit', amount: params.amount, revenueAccountId: source.id },
        { direction: 'credit', amount: params.amount, companyAccountId: company.id },
      ],
    });
  }

  /**
   * Agent float -> rider/owner wallet. The target is credited `amount`; the agent float is debited
   * `amount - promoDiscount` (the cash the agent collected) and the company promo-expense account
   * absorbs `promoDiscount`.
   */
  async transferAgentFloatInTx(
    tx: LedgerTx,
    params: {
      agentWalletId: number;
      targetWalletId: number;
      amount: number;
      promoDiscount?: number;
      externalReference: string;
      idempotencyKey?: string;
      actorUserId: number;
      description?: string;
    },
  ): Promise<LedgerTransactionWithLines> {
    if (!(params.amount > 0)) {
      apiBadRequest(LedgerCodes.topUpPositive);
    }
    const discountCents = toCents(params.promoDiscount ?? 0);
    const amountCents = toCents(params.amount);
    if (discountCents < 0 || discountCents >= amountCents) {
      apiBadRequest(LedgerCodes.agentTopUpInvalid);
    }

    const source = await tx.orm.public.Wallet.first({ id: params.agentWalletId });
    if (!source) {
      throw new NotFoundException(`Wallet ${params.agentWalletId} not found`);
    }
    if (source.agentId == null) {
      apiBadRequest(LedgerCodes.sourceNotAgentFloat);
    }

    const agent = await tx.orm.public.Agent.first({ id: source.agentId });
    if (!agent || agent.userId !== params.actorUserId) {
      apiBadRequest(LedgerCodes.agentFloatWrongUser);
    }
    if (agent.status !== 'active') {
      apiBadRequest(LedgerCodes.agentInactive);
    }

    const target = await tx.orm.public.Wallet.first({ id: params.targetWalletId });
    if (!target) {
      throw new NotFoundException(`Wallet ${params.targetWalletId} not found`);
    }

    const targetIsRider = target.userId != null && target.ownerId == null && target.agentId == null;
    const targetIsOwner = target.ownerId != null && target.userId == null && target.agentId == null;
    if (!targetIsRider && !targetIsOwner) {
      apiBadRequest(LedgerCodes.topUpTargetRiderOrOwner);
    }
    await this.assertTopUpTargetActive(tx, target);

    if (source.currency !== target.currency) {
      apiBadRequest(LedgerCodes.agentTargetCurrencyMismatch);
    }

    const cashCents = amountCents - discountCents;
    this.assertWalletSolvent(source, fromCents(cashCents));
    const lines: LedgerLineInput[] = [
      { direction: 'debit', amount: fromCents(cashCents), walletId: source.id },
      { direction: 'credit', amount: fromCents(amountCents), walletId: target.id },
    ];
    if (discountCents > 0) {
      const promo = await this.resolveSystemAccount(tx, PROMO_EXPENSE_ACCOUNT_CODE);
      lines.push({ direction: 'debit', amount: fromCents(discountCents), revenueAccountId: promo.id });
    }

    return this.postTransaction(tx, {
      kind: 'agent_topup',
      walletId: target.id,
      actorUserId: params.actorUserId,
      externalReference: params.externalReference,
      idempotencyKey: params.idempotencyKey,
      description: params.description,
      lines,
    });
  }

  static agentCommissionIdempotencyKey(topUpTransactionId: number): string {
    return `agent-commission:${topUpTransactionId}`;
  }

  /**
   * Pays an agent's commission on one top-up into their float wallet (e-value), funded by the
   * `agent_commissions` expense account. The idempotency key `agent-commission:<topUpTxId>` makes a
   * second commission for the same top-up fail at the database (unique), even if callers race.
   */
  async creditAgentCommissionInTx(
    tx: LedgerTx,
    params: {
      agentWalletId: number;
      topUpTransactionId: number;
      amount: number;
      actorUserId: number;
      description?: string;
    },
  ): Promise<LedgerTransactionWithLines> {
    if (!(params.amount > 0)) {
      apiBadRequest(LedgerCodes.positiveAmount);
    }

    const wallet = await tx.orm.public.Wallet.first({ id: params.agentWalletId });
    if (!wallet) {
      throw new NotFoundException(`Wallet ${params.agentWalletId} not found`);
    }
    if (wallet.agentId == null) {
      apiBadRequest(LedgerCodes.sourceNotAgentFloat);
    }

    const expense = await this.resolveSystemAccount(tx, AGENT_COMMISSION_EXPENSE_ACCOUNT_CODE);
    if (wallet.currency !== expense.currency) {
      apiBadRequest(LedgerCodes.currencyMismatchWalletRevenue);
    }

    return this.postTransaction(tx, {
      kind: 'agent_commission',
      walletId: wallet.id,
      actorUserId: params.actorUserId,
      idempotencyKey: LedgerService.agentCommissionIdempotencyKey(params.topUpTransactionId),
      description: params.description,
      lines: [
        { direction: 'debit', amount: params.amount, revenueAccountId: expense.id },
        { direction: 'credit', amount: params.amount, walletId: wallet.id },
      ],
    });
  }

  private async assertTopUpTargetActive(
    tx: LedgerTx,
    target: { userId: number | null; ownerId: number | null },
  ): Promise<void> {
    if (target.userId != null) {
      const user = await tx.orm.public.User.first({ id: target.userId });
      if (!user || !user.isActive || user.erasedAt != null) {
        apiBadRequest(LedgerCodes.topUpTargetInactive);
      }
      return;
    }
    if (target.ownerId != null) {
      const owner = await tx.orm.public.Owner.first({ id: target.ownerId });
      if (!owner || owner.status !== 'active') {
        apiBadRequest(LedgerCodes.topUpTargetInactive);
      }
    }
  }

  /** VAT included in a gross amount, in cents (`gross × rate / (1 + rate)`). */
  static inclusiveVatCents(grossCents: number, rateBps: number): number {
    if (!(rateBps > 0)) {
      return 0;
    }
    return Math.round((grossCents * rateBps) / (10_000 + rateBps));
  }

  static swapFeeVatRateBps(): number {
    const raw = Number(process.env['SWAP_FEE_VAT_RATE_BPS'] ?? '0');
    return Number.isFinite(raw) && raw > 0 ? raw : 0;
  }

  static swapFeeIdempotencyKey(swapTransactionId: number): string {
    return `swap-fee:${swapTransactionId}`;
  }

  /**
   * Debits the payer wallet for a swap fee. Gross fee is split into `swap_fees` revenue and
   * `tax_payable` (inclusive VAT). Idempotency key `swap-fee:<swapId>` makes a second capture
   * for the same swap fail at the database (unique), even if callers race.
   */
  async captureSwapFeeInTx(
    tx: LedgerTx,
    params: {
      walletId: number;
      amount: number;
      swapTransactionId: number;
      actorUserId?: number;
      description?: string;
    },
  ): Promise<{ ledgerTransaction: LedgerTransactionWithLines; walletBalanceAfter: number }> {
    if (!(params.amount > 0)) {
      apiBadRequest(LedgerCodes.swapFeePositive);
    }

    const wallet = await tx.orm.public.Wallet.first({ id: params.walletId });
    if (!wallet) {
      throw new NotFoundException(`Wallet ${params.walletId} not found`);
    }

    // Early, friendly failure; the authoritative check is the locked balance update in postTransaction.
    this.assertWalletSolvent(wallet, params.amount);

    const revenue = await this.resolveDefaultRevenueAccount(tx);
    if (wallet.currency !== revenue.currency) {
      apiBadRequest(LedgerCodes.currencyMismatchWalletRevenue);
    }

    const grossCents = toCents(params.amount);
    const vatCents = LedgerService.inclusiveVatCents(grossCents, LedgerService.swapFeeVatRateBps());
    const lines: LedgerLineInput[] = [
      { direction: 'debit', amount: fromCents(grossCents), walletId: wallet.id },
      { direction: 'credit', amount: fromCents(grossCents - vatCents), revenueAccountId: revenue.id },
    ];
    if (vatCents > 0) {
      const tax = await this.resolveSystemAccount(tx, TAX_PAYABLE_ACCOUNT_CODE);
      lines.push({ direction: 'credit', amount: fromCents(vatCents), revenueAccountId: tax.id });
    }

    const ledgerTransaction = await this.postTransaction(tx, {
      kind: 'swap_fee',
      walletId: wallet.id,
      swapTransactionId: params.swapTransactionId,
      idempotencyKey: LedgerService.swapFeeIdempotencyKey(params.swapTransactionId),
      actorUserId: params.actorUserId,
      description: params.description ?? `Swap fee for transaction ${params.swapTransactionId}`,
      lines,
    });

    return {
      ledgerTransaction,
      walletBalanceAfter: await this.walletBalance(tx, wallet.id),
    };
  }

  /** Fully reverses the captured swap fee: each original credit line is debited back to the wallet. */
  async refundSwapFeeInTx(
    tx: LedgerTx,
    params: { swapTransactionId: number; actorUserId: number; reason?: string },
  ): Promise<{ ledgerTransaction: LedgerTransactionWithLines; walletBalanceAfter: number }> {
    const capture = await tx.orm.public.LedgerTransaction.include('lines').first({
      idempotencyKey: LedgerService.swapFeeIdempotencyKey(params.swapTransactionId),
    });
    if (!capture || capture.walletId == null) {
      apiBadRequest(LedgerCodes.refundExceedsCapture);
    }

    const lines: LedgerLineInput[] = capture.lines.map((line) =>
      line.walletId != null
        ? { direction: 'credit', amount: Number(line.amount), walletId: line.walletId }
        : { direction: 'debit', amount: Number(line.amount), revenueAccountId: line.revenueAccountId! },
    );

    const ledgerTransaction = await this.postTransaction(tx, {
      kind: 'swap_refund',
      walletId: capture.walletId,
      swapTransactionId: params.swapTransactionId,
      idempotencyKey: `swap-refund:${params.swapTransactionId}`,
      reversesTransactionId: capture.id,
      actorUserId: params.actorUserId,
      description: params.reason ?? `Refund of swap fee for transaction ${params.swapTransactionId}`,
      lines,
    });

    return {
      ledgerTransaction,
      walletBalanceAfter: await this.walletBalance(tx, capture.walletId),
    };
  }

  /**
   * Records money received against a bike sale. Revenue is recognised per payment (cash basis):
   * - `wallet`: debit the owner's fleet wallet, credit `bike_sales`;
   * - cash / mobile money / bank transfer: debit `bike_sales_collections` (clearing), credit `bike_sales`.
   * Cash, mobile-money and bank payments need their proof (receipt number or provider reference),
   * which is unique ledger-wide so the same receipt cannot be recorded twice. Wallet payments need none.
   */
  async recordSalePaymentInTx(
    tx: LedgerTx,
    params: {
      saleId: number;
      saleNumber: string;
      currency: string;
      amount: number;
      method: SalePaymentMethod;
      reference?: string;
      walletId?: number;
      actorUserId: number;
      idempotencyKey?: string;
    },
  ): Promise<LedgerTransactionWithLines> {
    if (!(params.amount > 0)) {
      apiBadRequest(LedgerCodes.positiveAmount);
    }
    const reference = params.reference?.trim() || undefined;
    if (params.method !== 'wallet' && !reference) {
      apiBadRequest(LedgerCodes.salePaymentReferenceRequired);
    }

    const revenue = await this.resolveSystemAccount(tx, BIKE_SALES_ACCOUNT_CODE);
    if (revenue.currency !== params.currency) {
      apiBadRequest(LedgerCodes.salePaymentCurrencyMismatch);
    }

    const description = `Payment for sale ${params.saleNumber}`;

    if (params.method === 'wallet') {
      const wallet = params.walletId != null ? await tx.orm.public.Wallet.first({ id: params.walletId }) : null;
      if (!wallet) {
        throw new NotFoundException('Owner wallet not found');
      }
      if (wallet.currency !== params.currency) {
        apiBadRequest(LedgerCodes.salePaymentCurrencyMismatch);
      }
      // Early, friendly failure; the authoritative check is the locked balance update in postTransaction.
      this.assertWalletSolvent(wallet, params.amount);
      return this.postTransaction(tx, {
        kind: 'bike_sale_payment',
        walletId: wallet.id,
        externalReference: reference,
        idempotencyKey: params.idempotencyKey,
        actorUserId: params.actorUserId,
        description,
        lines: [
          { direction: 'debit', amount: params.amount, walletId: wallet.id },
          { direction: 'credit', amount: params.amount, revenueAccountId: revenue.id },
        ],
      });
    }

    const collections = await this.resolveSystemAccount(tx, BIKE_SALES_COLLECTIONS_ACCOUNT_CODE);
    return this.postTransaction(tx, {
      kind: 'bike_sale_payment',
      fundingMethod: params.method,
      externalReference: reference,
      idempotencyKey: params.idempotencyKey,
      actorUserId: params.actorUserId,
      description,
      lines: [
        { direction: 'debit', amount: params.amount, revenueAccountId: collections.id },
        { direction: 'credit', amount: params.amount, revenueAccountId: revenue.id },
      ],
    });
  }

  /** Reverses one sale payment line for line: money goes back where it came from. */
  async refundSalePaymentInTx(
    tx: LedgerTx,
    params: { paymentLedgerTransactionId: number; actorUserId: number; reason?: string },
  ): Promise<LedgerTransactionWithLines> {
    const payment = await tx.orm.public.LedgerTransaction.include('lines').first({
      id: params.paymentLedgerTransactionId,
    });
    if (!payment || payment.kind !== 'bike_sale_payment') {
      apiBadRequest(LedgerCodes.refundExceedsCapture);
    }

    const lines: LedgerLineInput[] = payment.lines.map((line) => ({
      direction: line.direction === 'debit' ? 'credit' : 'debit',
      amount: Number(line.amount),
      walletId: line.walletId ?? undefined,
      revenueAccountId: line.revenueAccountId ?? undefined,
    }));

    return this.postTransaction(tx, {
      kind: 'bike_sale_refund',
      walletId: payment.walletId ?? undefined,
      idempotencyKey: `sale-refund:${payment.id}`,
      reversesTransactionId: payment.id,
      actorUserId: params.actorUserId,
      description: params.reason ?? `Refund of ${payment.description ?? `payment ${payment.id}`}`,
      lines,
    });
  }

  /** Moves a wallet's remaining balance to `forfeited_balances` (account erasure with acknowledged forfeiture). */
  async forfeitWalletBalanceInTx(
    tx: LedgerTx,
    params: { walletId: number; actorUserId?: number; reason: string },
  ): Promise<LedgerTransactionWithLines | null> {
    const wallet = await tx.orm.public.Wallet.where({ id: params.walletId }).forNoKeyUpdate().first();
    if (!wallet) {
      throw new NotFoundException(`Wallet ${params.walletId} not found`);
    }
    const cents = toCents(wallet.balance);
    if (cents <= 0) {
      return null;
    }
    const forfeited = await this.resolveSystemAccount(tx, FORFEITED_BALANCES_ACCOUNT_CODE);
    return this.postTransaction(tx, {
      kind: 'forfeiture',
      walletId: wallet.id,
      actorUserId: params.actorUserId,
      description: params.reason,
      lines: [
        { direction: 'debit', amount: fromCents(cents), walletId: wallet.id },
        { direction: 'credit', amount: fromCents(cents), revenueAccountId: forfeited.id },
      ],
    });
  }

  assertWalletSolvent(wallet: Wallet, debitAmount: number): void {
    if (toCents(wallet.balance) < toCents(debitAmount)) {
      apiBadRequest(LedgerCodes.insufficientWalletBalance);
    }
  }

  async listTransactionsForWallet(walletId: number, limit = 50) {
    const lines = await this.prisma.db.orm.public.LedgerLine.where({ walletId })
      .orderBy((line) => line.id.desc())
      .limit(limit * 3)
      .all();
    const ids = [...new Set(lines.map((line) => line.transactionId))].slice(0, limit);
    return this.loadTransactions(ids);
  }

  async listTransactionsForCompanyAccount(companyAccountId: number, limit = 50) {
    const lines = await this.prisma.db.orm.public.LedgerLine.where({ companyAccountId })
      .orderBy((line) => line.id.desc())
      .limit(limit * 3)
      .all();
    const ids = [...new Set(lines.map((line) => line.transactionId))].slice(0, limit);
    return this.loadTransactions(ids);
  }

  private async loadTransactions(ids: number[]) {
    const rows = (
      await Promise.all(
        ids.map((id) => this.prisma.db.orm.public.LedgerTransaction.include('lines').first({ id })),
      )
    ).filter((row) => row != null);
    return rows.sort((a, b) => b.id - a.id);
  }

  async listTransactionsForActor(
    actorUserId: number,
    options?: { kinds?: readonly LedgerTransaction['kind'][] },
    limit = 100,
  ) {
    const kinds = options?.kinds?.length ? [...options.kinds] : null;
    const byActor = this.prisma.db.orm.public.LedgerTransaction.include('lines').where({ actorUserId });
    const query = kinds ? byActor.where((row) => row.kind.in(kinds)) : byActor;
    return query
      .orderBy((row) => row.id.desc())
      .limit(limit)
      .all();
  }
}
