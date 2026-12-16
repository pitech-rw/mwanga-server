import { apiBadRequest } from '../errors/api-error.js';
import { SalesCodes } from '../errors/codes.js';
import { centsToNumeric, hasAtMostTwoDecimals, toCents } from '../ledger/money.js';
import type { InstalmentFrequency, SalePaymentPlan } from '../prisma/types.js';

export type SaleTermsInput = {
  paymentPlan: SalePaymentPlan;
  listPrice: number;
  discountAmount?: number | null;
  depositAmount?: number | null;
  instalmentAmount?: number | null;
  instalmentFrequency?: InstalmentFrequency | null;
  instalmentCount?: number | null;
  firstDueDate?: Date | null;
};

/** Validated terms, money as Numeric(10,2) strings ready to store. */
export type SaleTerms = {
  paymentPlan: SalePaymentPlan;
  listPrice: string;
  discountAmount: string;
  totalPrice: string;
  depositAmount: string;
  instalmentAmount: string | null;
  instalmentFrequency: InstalmentFrequency | null;
  instalmentCount: number | null;
  firstDueDate: Date | null;
};

function cents(amount: number): number {
  if (!hasAtMostTwoDecimals(amount)) {
    apiBadRequest(SalesCodes.amountPrecision);
  }
  return toCents(amount);
}

/**
 * Checks price and plan and derives the total:
 * - `full`: the whole total is due before handover (deposit = total), no instalment fields;
 * - `instalment`: 0 ≤ deposit < total, and `count` instalments of `instalmentAmount` cover the
 *   financed balance, the last one being the remainder (so it must be > 0).
 */
export function normalizeSaleTerms(input: SaleTermsInput): SaleTerms {
  const listCents = cents(input.listPrice);
  const discountCents = cents(input.discountAmount ?? 0);
  const totalCents = listCents - discountCents;
  if (discountCents < 0 || totalCents <= 0) {
    apiBadRequest(SalesCodes.totalNotPositive);
  }

  const base = {
    paymentPlan: input.paymentPlan,
    listPrice: centsToNumeric(listCents),
    discountAmount: centsToNumeric(discountCents),
    totalPrice: centsToNumeric(totalCents),
  };

  if (input.paymentPlan === 'full') {
    const hasInstalmentField =
      input.instalmentAmount != null ||
      input.instalmentFrequency != null ||
      input.instalmentCount != null ||
      input.firstDueDate != null;
    if (hasInstalmentField) {
      apiBadRequest(SalesCodes.instalmentTermsNotAllowed);
    }
    if (input.depositAmount != null && cents(input.depositAmount) !== totalCents) {
      apiBadRequest(SalesCodes.depositOutOfRange);
    }
    return {
      ...base,
      depositAmount: centsToNumeric(totalCents),
      instalmentAmount: null,
      instalmentFrequency: null,
      instalmentCount: null,
      firstDueDate: null,
    };
  }

  if (
    input.depositAmount == null ||
    input.instalmentAmount == null ||
    input.instalmentFrequency == null ||
    input.instalmentCount == null ||
    input.firstDueDate == null
  ) {
    apiBadRequest(SalesCodes.instalmentTermsRequired);
  }

  const depositCents = cents(input.depositAmount);
  if (depositCents < 0 || depositCents >= totalCents) {
    apiBadRequest(SalesCodes.depositOutOfRange);
  }

  const eachCents = cents(input.instalmentAmount);
  const count = input.instalmentCount;
  const financedCents = totalCents - depositCents;
  if (
    eachCents <= 0 ||
    !Number.isInteger(count) ||
    count < 1 ||
    eachCents * count < financedCents ||
    eachCents * (count - 1) >= financedCents
  ) {
    apiBadRequest(SalesCodes.instalmentsDoNotCoverBalance, {
      params: { financed: centsToNumeric(financedCents) },
    });
  }

  return {
    ...base,
    depositAmount: centsToNumeric(depositCents),
    instalmentAmount: centsToNumeric(eachCents),
    instalmentFrequency: input.instalmentFrequency,
    instalmentCount: count,
    firstDueDate: input.firstDueDate,
  };
}

/** Money needed before the bike may be handed over. */
export function handoverRequiredCents(sale: {
  paymentPlan: SalePaymentPlan;
  totalPrice: number | string;
  depositAmount: number | string;
}): number {
  return toCents(sale.paymentPlan === 'full' ? sale.totalPrice : sale.depositAmount);
}
