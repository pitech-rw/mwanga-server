import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  buildTopUpReceiptDocument,
  reprintTopUpReceiptDocument,
  type BuildTopUpReceiptInput,
} from './top-up-receipt.builder.js';
import type { AgentTopUpReceiptDocument } from './top-up-receipt.types.js';

const PINNED_ENV = [
  'RECEIPT_MERCHANT_NAME',
  'RECEIPT_MERCHANT_TIN',
  'RECEIPT_MERCHANT_ADDRESS',
  'RECEIPT_SUPPORT_PHONE',
  'RECEIPT_TIMEZONE',
] as const;

function input(overrides: Partial<BuildTopUpReceiptInput> = {}): BuildTopUpReceiptInput {
  return {
    receiptNumber: 'TU-2026-000001',
    issuedAt: new Date('2026-11-27T10:00:00.000Z'),
    locale: 'fr',
    agent: { id: 1, name: 'Agent A' },
    rider: { userId: 2, name: 'Jean Moto', phone: '+250700000000' },
    wallet: { id: 3, currency: 'USD', balanceBefore: 10, balanceAfter: 60 },
    quote: {
      cashCollected: 50,
      discountAmount: 0,
      taxableBase: 50,
      taxAmount: 0,
      taxRateBps: 0,
      walletCredit: 50,
      pricingVersion: '2026-11-27',
    },
    ledgerTransactionId: 99,
    ledgerReference: 'ltx_01KCPZ6E8Q7W3N5V2R4T6Y8B0D',
    ...overrides,
  };
}

describe('buildTopUpReceiptDocument', () => {
  const saved: Partial<Record<(typeof PINNED_ENV)[number], string>> = {};

  beforeEach(() => {
    for (const name of PINNED_ENV) {
      saved[name] = process.env[name];
      delete process.env[name];
    }
    process.env['RECEIPT_TIMEZONE'] = 'Africa/Kigali';
  });

  afterEach(() => {
    for (const name of PINNED_ENV) {
      if (saved[name] === undefined) {
        delete process.env[name];
      } else {
        process.env[name] = saved[name];
      }
    }
  });

  it('builds French text lines by default', () => {
    const document = buildTopUpReceiptDocument(input());

    expect(document.locale).toBe('fr');
    expect(document.layout.columns).toBe(32);
    expect(document.textLines[0]?.trim()).toBe('REÇU DE RECHARGE');
    expect(document.textLines).toContain('N° reçu: TU-2026-000001');
    expect(document.textLines).toContain('Date: 27/11/2026 12:00');
    expect(document.textLines).toContain('Crédit portefeuille    50,00 USD');
    const refLine = document.textLines.indexOf('Réf. transaction:');
    expect(document.textLines[refLine + 1]).toBe('ltx_01KCPZ6E8Q7W3N5V2R4T6Y8B0D');
    expect(document.textLines.some((line) => line.includes(': 99'))).toBe(false);
  });

  it('prints English dates day-first', () => {
    const document = buildTopUpReceiptDocument(input({ locale: 'en' }));
    expect(document.textLines).toContain('Date: 27/11/2026 12:00');
  });

  it('prints the receipt number once, near the top', () => {
    const document = buildTopUpReceiptDocument(input());
    expect(document.textLines.filter((line) => line.includes('TU-2026-000001'))).toHaveLength(1);
    expect(document.textLines.at(-1)?.trim()).toBe('Merci');
  });

  it('marks duplicate banner when reprint is true', () => {
    const document = buildTopUpReceiptDocument(input({ reprint: true }));
    expect(document.textLines.some((line) => line.includes('DUPLICATA'))).toBe(true);
  });

  it('prints the agent phone and the support line only when they are set', () => {
    const without = buildTopUpReceiptDocument(input({ locale: 'en' }));
    expect(without.textLines.filter((line) => line.startsWith('Phone:'))).toEqual(['Phone: +250700000000']);
    expect(without.textLines.some((line) => line.startsWith('Support'))).toBe(false);

    process.env['RECEIPT_SUPPORT_PHONE'] = '+250788999999';
    const withBoth = buildTopUpReceiptDocument(
      input({ locale: 'en', agent: { id: 1, name: 'Agent A', phone: '+250788111111' } }),
    );
    const agentLine = withBoth.textLines.indexOf('Agent: Agent A');
    expect(withBoth.textLines[agentLine + 1]).toBe('Phone: +250788111111');
    expect(withBoth.textLines.slice(-8)).toEqual([
      'Transaction ref:',
      'ltx_01KCPZ6E8Q7W3N5V2R4T6Y8B0D',
      '',
      '',
      '',
      '',
      'Support: +250788999999',
      '           Thank you',
    ]);
    expect(withBoth.merchant.supportPhone).toBe('+250788999999');
    expect(withBoth.agent.phone).toBe('+250788111111');
  });

  it('prints the discount as a negative line with its code', () => {
    const document = buildTopUpReceiptDocument(
      input({
        locale: 'en',
        quote: {
          cashCollected: 45,
          discountAmount: 5,
          discountCode: 'WELCOME',
          taxableBase: 50,
          taxAmount: 0,
          taxRateBps: 0,
          walletCredit: 50,
          pricingVersion: '2026-11-27',
        },
      }),
    );
    const amounts = document.textLines.filter((line) => /\d USD$/.test(line));
    expect(amounts.slice(0, 3)).toEqual([
      'Wallet credit          50.00 USD',
      'Discount (WELCOME)     -5.00 USD',
      'Cash received          45.00 USD',
    ]);
  });

  it('prints RWF without decimals and keeps every line within 32 columns', () => {
    process.env['RECEIPT_MERCHANT_ADDRESS'] = 'KG 7 Avenue, Kimironko Sector, Gasabo District, Kigali';
    for (const locale of ['fr', 'en'] as const) {
      const document = buildTopUpReceiptDocument(
        input({
          locale,
          reprint: true,
          agent: { id: 1, name: 'Station Kimironko Marché Centre', phone: '+250788111111' },
          rider: undefined,
          owner: { ownerId: 2, name: 'Jean-Baptiste Uwimana Nkurunziza', phone: '+250788000000' },
          wallet: { id: 3, currency: 'RWF', balanceBefore: 1_250_000, balanceAfter: 1_350_000 },
          quote: {
            cashCollected: 95_000,
            discountAmount: 5_000,
            discountCode: 'BIENVENUE2026',
            taxableBase: 100_000,
            taxAmount: 15_254,
            taxRateBps: 1800,
            walletCredit: 100_000,
            pricingVersion: '2026-11-27',
          },
        }),
      );

      for (const line of document.textLines) {
        expect(line.length, line).toBeLessThanOrEqual(32);
        expect(line, 'no-break spaces may not print one column wide').not.toMatch(/[  ]/);
      }
      const text = document.textLines.join('\n');
      expect(text).not.toMatch(/[.,]00 RWF/);
      expect(text).toContain(locale === 'fr' ? '1 350 000 RWF' : '1,350,000 RWF');
      expect(text).toContain('Nkurunziza');
      expect(text).toContain('Centre');
    }
  });

  it('keeps the full label when the amount does not fit beside it', () => {
    const document = buildTopUpReceiptDocument(
      input({
        quote: {
          cashCollected: 1_000_000,
          discountAmount: 0,
          taxableBase: 1_000_000,
          taxAmount: 0,
          taxRateBps: 0,
          walletCredit: 1_000_000,
          pricingVersion: '2026-11-27',
        },
      }),
    );
    const at = document.textLines.indexOf('Crédit portefeuille');
    expect(at).toBeGreaterThan(-1);
    expect(document.textLines[at + 1]).toBe('1 000 000,00 USD'.padStart(32));
  });
});

describe('reprintTopUpReceiptDocument', () => {
  it('re-renders a stored receipt with the DUPLICATE banner and the reprint time', () => {
    process.env['RECEIPT_TIMEZONE'] = 'Africa/Kigali';
    const issued = buildTopUpReceiptDocument(input());
    expect(issued.textLines.some((line) => line.includes('DUPLICATA'))).toBe(false);

    const duplicate = reprintTopUpReceiptDocument(issued, new Date('2026-12-17T12:05:00.000Z'));
    expect(duplicate.reprint).toBe(true);
    expect(duplicate.textLines.map((line) => line.trim())).toContain('DUPLICATA 17/12/2026 14:05');
    expect(duplicate.textLines.filter((line) => !line.includes('DUPLICATA') && line !== '-'.repeat(32))).toEqual(
      issued.textLines.filter((line) => line !== '-'.repeat(32)),
    );
  });

  it('reprints a receipt stored before agent phone and support were printed', () => {
    const stored = JSON.parse(
      JSON.stringify({
        kind: 'agent_rider_topup',
        locale: 'en',
        receiptNumber: 'TU-2026-000007',
        issuedAt: '2026-11-28T08:00:00.000Z',
        reprint: false,
        merchant: { name: 'Mwanga', tin: '', address: '' },
        agent: { id: 1, name: 'Agent A' },
        rider: { userId: 2, name: 'Jean Moto' },
        wallet: { id: 3, currency: 'USD', balanceBefore: 0, balanceAfter: 25 },
        amounts: {
          currency: 'USD',
          cashCollected: 25,
          discountAmount: 0,
          taxAmount: 0,
          walletCredit: 25,
          taxRateBps: 0,
        },
        ledgerTransactionId: 100,
        layout: { paperWidthMm: 58, columns: 32 },
        textLines: ['old layout'],
      }),
    ) as AgentTopUpReceiptDocument;

    const duplicate = reprintTopUpReceiptDocument(stored, new Date('2026-12-17T12:05:00.000Z'));
    expect(duplicate.textLines.some((line) => line.includes('DUPLICATE'))).toBe(true);
    expect(duplicate.textLines).toContain('Customer: Jean Moto');
    // Stored before receipts carried the ledger reference: the id is still printed.
    expect(duplicate.textLines).toContain('Transaction ref: 100');
    expect(duplicate.textLines.some((line) => line.startsWith('Phone') || line.startsWith('Support'))).toBe(false);
  });
});
