import type {
  FloatFundingMethod,
  LedgerDirection,
  LedgerLine,
  LedgerTransaction,
  LedgerTransactionKind,
} from '../prisma/types.js';

export type LedgerTransactionWithLines = LedgerTransaction & { lines: LedgerLine[] };

export type LedgerLineInput = {
  direction: LedgerDirection;
  amount: number;
  companyAccountId?: number;
  walletId?: number;
  revenueAccountId?: number;
};

export type PostTransactionInput = {
  kind: LedgerTransactionKind;
  /** Balanced lines: at least one debit and one credit, Σdebit = Σcredit. */
  lines: readonly LedgerLineInput[];
  /** The counterparty's reference (cash receipt number, mobile money or bank id); our own is `reference`. */
  externalReference?: string;
  /** For a reversal: the transaction it reverses. */
  reversesTransactionId?: number;
  fundingMethod?: FloatFundingMethod;
  payerPhone?: string;
  idempotencyKey?: string;
  actorUserId?: number;
  walletId?: number;
  swapTransactionId?: number;
  description?: string;
};

export const DEFAULT_REVENUE_ACCOUNT_CODE = 'swap_fees';

/** Contra account for verified inbound bank transfers credited to company float. */
export const COMPANY_FLOAT_SOURCE_REVENUE_CODE = 'company_float_source';

/** Company-funded top-up promotions (discount absorbed by the company). */
export const PROMO_EXPENSE_ACCOUNT_CODE = 'promo_expense';

/** Commission paid to agents on their top-ups, credited to their float as e-value. */
export const AGENT_COMMISSION_EXPENSE_ACCOUNT_CODE = 'agent_commissions';

/** Output VAT collected inside swap fees, owed to the tax authority. */
export const TAX_PAYABLE_ACCOUNT_CODE = 'tax_payable';

/** Bike sale payments (cash basis: recognised as each payment is received). */
export const BIKE_SALES_ACCOUNT_CODE = 'bike_sales';

/** Cash, mobile-money and bank payments collected against bike sales, pending banking. */
export const BIKE_SALES_COLLECTIONS_ACCOUNT_CODE = 'bike_sales_collections';

/** Balances released from erased accounts. */
export const FORFEITED_BALANCES_ACCOUNT_CODE = 'forfeited_balances';
