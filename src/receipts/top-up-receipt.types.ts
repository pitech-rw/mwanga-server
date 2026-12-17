import type { ReceiptLocale } from './receipt-config.js';

export type AgentTopUpReceiptDocument = {
  kind: 'agent_rider_topup' | 'agent_owner_topup';
  locale: ReceiptLocale;
  receiptNumber: string;
  issuedAt: string;
  reprint: boolean;
  /** When this duplicate was printed; set only on a reprint, never stored. */
  reprintedAt?: string;
  merchant: {
    name: string;
    tin?: string;
    address?: string;
    /** Absent on receipts issued before it was printed. */
    supportPhone?: string;
  };
  agent: {
    id: number;
    name: string;
    /** Absent on receipts issued before it was printed. */
    phone?: string;
  };
  /** Present on `agent_rider_topup` receipts. */
  rider?: {
    userId: number;
    name: string;
    phone?: string;
  };
  /** Present on `agent_owner_topup` receipts. */
  owner?: {
    ownerId: number;
    name: string;
    phone?: string;
  };
  wallet: {
    id: number;
    currency: string;
    balanceBefore: number;
    balanceAfter: number;
  };
  amounts: {
    currency: string;
    cashCollected: number;
    discountAmount: number;
    taxAmount: number;
    walletCredit: number;
    taxRateBps: number;
    discountCode?: string;
  };
  ledgerTransactionId: number;
  /** The ledger transaction's `ltx_…` reference, printed as the transaction ref. Absent on receipts issued before it existed. */
  ledgerReference?: string;
  layout: {
    paperWidthMm: 58;
    columns: 32;
  };
  textLines: string[];
};

/** Commission paid to the agent for one top-up. Never printed on the customer's receipt. */
export type AgentTopUpCommission = {
  amount: number;
  rateBps: number;
  currency: string;
  ledgerTransactionId: number;
};

export type AgentTopUpResponse = {
  transaction: import('../prisma/types.js').LedgerTransaction;
  receipt: AgentTopUpReceiptDocument | null;
  /** `null` when commission is off or rounds down to nothing for this top-up. */
  commission: AgentTopUpCommission | null;
};

export function parseReceiptDocument(raw: string): AgentTopUpReceiptDocument {
  return JSON.parse(raw) as AgentTopUpReceiptDocument;
}

export function serializeReceiptDocument(document: AgentTopUpReceiptDocument): string {
  return JSON.stringify(document);
}