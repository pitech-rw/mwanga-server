import type {
  LedgerDirection,
  LedgerTransactionKind,
  SalePaymentKind,
  SalePaymentMethod,
  SaleStatus,
  SwapTransaction,
} from '../prisma/types.js';

/** Which field the searched text matched. */
export type LookupMatchedBy = 'receiptNumber' | 'saleNumber' | 'ledgerReference' | 'externalReference';

export type LookupLedgerLine = {
  direction: LedgerDirection;
  amount: number;
  walletId: number | null;
  companyAccountId: number | null;
  revenueAccountId: number | null;
};

/** A ledger entry, with the references of the entries it reverses or is reversed by. */
export type LookupLedgerEntry = {
  id: number;
  reference: string;
  kind: LedgerTransactionKind;
  createdAt: string;
  externalReference: string | null;
  description: string | null;
  fundingMethod: string | null;
  payerPhone: string | null;
  reversesTransactionId: number | null;
  /** `reference` of the entry this one reverses. */
  reverses: string | null;
  /** `reference` of the entry that reverses this one. */
  reversedBy: string | null;
  lines: LookupLedgerLine[];
};

/** One later entry on a wallet: what happened to the money afterwards. Credit is +, debit −. */
export type WalletActivityRow = {
  reference: string;
  kind: LedgerTransactionKind;
  createdAt: string;
  description: string | null;
  amount: number;
};

export type LookupPerson = { id: number; name: string; phone: string | null };

export type TopUpLookup = {
  receiptNumber: string;
  issuedAt: string;
  reprintCount: number;
  currency: string;
  amounts: {
    cashCollected: number;
    discountAmount: number;
    discountCode: string | null;
    taxAmount: number;
    walletCredit: number;
    commissionAmount: number;
    commissionRateBps: number;
  };
  agent: LookupPerson & { status: string };
  customer: LookupPerson & { kind: 'rider' | 'owner' };
  wallet: { id: number; balanceBefore: number; balanceAfter: number; currentBalance: number };
  transaction: LookupLedgerEntry;
  walletActivityAfter: { rows: WalletActivityRow[]; truncated: boolean };
};

export type SaleLookup = {
  id: number;
  saleNumber: string;
  status: SaleStatus;
  currency: string;
  totalPrice: number;
  amountPaid: number;
  owner: LookupPerson | null;
  /** Set when a payment's reference was searched: that payment. */
  payment: {
    kind: SalePaymentKind;
    method: SalePaymentMethod;
    amount: number;
    reference: string | null;
    ledgerReference: string;
    createdAt: string;
  } | null;
};

export type LookupWalletHolder = {
  walletId: number;
  kind: 'rider' | 'owner' | 'agent' | null;
  holderId: number | null;
  name: string | null;
};

export type LookupSwap = {
  id: number;
  status: SwapTransaction['status'];
  paymentStatus: SwapTransaction['paymentStatus'];
  fee: number;
  createdAt: string;
  station: { id: number; code: string; name: string } | null;
  rider: LookupPerson | null;
};

export type LedgerLookup = {
  transaction: LookupLedgerEntry;
  wallets: LookupWalletHolder[];
  swap: LookupSwap | null;
};

export type TransactionLookupResult =
  | { kind: 'topUp'; matchedBy: LookupMatchedBy; topUp: TopUpLookup }
  | { kind: 'sale'; matchedBy: LookupMatchedBy; sale: SaleLookup }
  | { kind: 'ledger'; matchedBy: LookupMatchedBy; ledger: LedgerLookup };
