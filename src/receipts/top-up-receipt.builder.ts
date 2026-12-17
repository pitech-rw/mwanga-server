import type { TopUpQuote } from './top-up-pricing.js';
import {
  readReceiptDefaultLocale,
  readReceiptMerchantConfig,
  readReceiptTimezone,
  type ReceiptLocale,
} from './receipt-config.js';
import {
  formatReceiptDateTime,
  formatReceiptMoney,
  RECEIPT_COLUMNS,
  receiptCenter,
  receiptPadLine,
  receiptSeparator,
  receiptWrap,
} from './format-receipt-money.js';
import { receiptMessages } from './messages/index.js';
import type { AgentTopUpReceiptDocument } from './top-up-receipt.types.js';

export type BuildTopUpReceiptInput = {
  receiptNumber: string;
  issuedAt: Date;
  locale: ReceiptLocale;
  reprint?: boolean;
  agent: { id: number; name: string; phone?: string | null };
  rider?: { userId: number; name: string; phone?: string | null };
  owner?: { ownerId: number; name: string; phone?: string | null };
  wallet: { id: number; currency: string; balanceBefore: number; balanceAfter: number };
  quote: TopUpQuote;
  ledgerTransactionId: number;
  ledgerReference: string;
};

/** Everything a receipt prints from; old stored documents lack the newer optional fields. */
export type TopUpReceiptData = Omit<AgentTopUpReceiptDocument, 'textLines'>;

/** The printed lines for a receipt, from its data alone (no env reads except the time zone). */
export function renderTopUpReceiptLines(data: TopUpReceiptData): string[] {
  const messages = receiptMessages(data.locale);
  const intlLocale = data.locale === 'fr' ? 'fr-FR' : 'en-GB';
  const timeZone = readReceiptTimezone();
  const { amounts, merchant } = data;
  const money = (amount: number) => formatReceiptMoney(amount, amounts.currency, intlLocale);
  const field = (label: string, value: string) => receiptWrap(`${label}: ${value}`);

  const lines: string[] = [];
  lines.push(...receiptCenter(messages.title));
  lines.push(...receiptCenter(merchant.name));
  if (merchant.tin) {
    lines.push(...receiptCenter(`TIN ${merchant.tin}`));
  }
  if (merchant.address) {
    for (const part of merchant.address.split('\n')) {
      lines.push(...receiptCenter(part.trim()));
    }
  }
  lines.push(receiptSeparator());
  if (data.reprint) {
    const when = data.reprintedAt ? ` ${formatReceiptDateTime(new Date(data.reprintedAt), timeZone)}` : '';
    lines.push(...receiptCenter(`${messages.duplicate}${when}`));
    lines.push(receiptSeparator());
  }
  lines.push(...field(messages.receiptNo, data.receiptNumber));
  lines.push(...field(messages.date, formatReceiptDateTime(new Date(data.issuedAt), timeZone)));
  lines.push(receiptSeparator());

  lines.push(...field(messages.agent, data.agent.name));
  if (data.agent.phone) {
    lines.push(...field(messages.phone, data.agent.phone));
  }
  const holder = data.rider ?? data.owner;
  if (holder) {
    lines.push(...field(messages.rider, holder.name));
    if (holder.phone) {
      lines.push(...field(messages.phone, holder.phone));
    }
  }
  lines.push(receiptSeparator());

  lines.push(...receiptPadLine(messages.walletCredit, money(amounts.walletCredit)));
  if (amounts.discountAmount > 0) {
    const label = amounts.discountCode ? `${messages.discount} (${amounts.discountCode})` : messages.discount;
    lines.push(...receiptPadLine(label, `-${money(amounts.discountAmount)}`));
  }
  lines.push(...receiptPadLine(messages.cashCollected, money(amounts.cashCollected)));
  if (amounts.taxAmount > 0) {
    lines.push(...receiptPadLine(messages.tax, money(amounts.taxAmount)));
  }
  lines.push(...receiptPadLine(messages.balanceBefore, money(data.wallet.balanceBefore)));
  lines.push(...receiptPadLine(messages.balanceAfter, money(data.wallet.balanceAfter)));
  lines.push(receiptSeparator());

  lines.push(...field(messages.transactionRef, data.ledgerReference ?? String(data.ledgerTransactionId)));
  if (merchant.supportPhone) {
    lines.push('', '', '', '');
    lines.push(...field(messages.support, merchant.supportPhone));
  }
  lines.push(...receiptCenter(messages.thankYou));
  return lines;
}

export function buildTopUpReceiptDocument(input: BuildTopUpReceiptInput): AgentTopUpReceiptDocument {
  const locale = input.locale ?? readReceiptDefaultLocale();
  const currency = input.wallet.currency;
  if (!input.rider && !input.owner) {
    throw new Error('Top-up receipt needs a rider or an owner');
  }

  const data: TopUpReceiptData = {
    kind: input.rider ? 'agent_rider_topup' : 'agent_owner_topup',
    locale,
    receiptNumber: input.receiptNumber,
    issuedAt: input.issuedAt.toISOString(),
    reprint: input.reprint === true,
    merchant: readReceiptMerchantConfig(),
    agent: { id: input.agent.id, name: input.agent.name, phone: input.agent.phone ?? undefined },
    ...(input.rider
      ? {
          rider: {
            userId: input.rider.userId,
            name: input.rider.name,
            phone: input.rider.phone ?? undefined,
          },
        }
      : {}),
    ...(input.owner
      ? {
          owner: {
            ownerId: input.owner.ownerId,
            name: input.owner.name,
            phone: input.owner.phone ?? undefined,
          },
        }
      : {}),
    wallet: {
      id: input.wallet.id,
      currency,
      balanceBefore: input.wallet.balanceBefore,
      balanceAfter: input.wallet.balanceAfter,
    },
    amounts: {
      currency,
      cashCollected: input.quote.cashCollected,
      discountAmount: input.quote.discountAmount,
      taxAmount: input.quote.taxAmount,
      walletCredit: input.quote.walletCredit,
      taxRateBps: input.quote.taxRateBps,
      discountCode: input.quote.discountCode,
    },
    ledgerTransactionId: input.ledgerTransactionId,
    ledgerReference: input.ledgerReference,
    layout: { paperWidthMm: 58, columns: RECEIPT_COLUMNS },
  };

  return { ...data, textLines: renderTopUpReceiptLines(data) };
}

/**
 * A stored receipt as a duplicate: the same data, re-rendered with the DUPLICATE banner and the time
 * of this reprint. The stored lines never carry the banner, so printing them as-is would not show it.
 */
export function reprintTopUpReceiptDocument(
  stored: AgentTopUpReceiptDocument,
  reprintedAt: Date,
): AgentTopUpReceiptDocument {
  const data: TopUpReceiptData = { ...stored, reprint: true, reprintedAt: reprintedAt.toISOString() };
  return { ...data, textLines: renderTopUpReceiptLines(data) };
}
