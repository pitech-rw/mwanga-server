import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DEFAULT_CURRENCY } from '../config/default-currency.js';
import type { db as Db } from '../prisma/db.js';
import { PrismaService } from '../prisma.service.js';
import {
  COMPANY_FLOAT_SOURCE_REVENUE_CODE,
  DEFAULT_REVENUE_ACCOUNT_CODE,
  FORFEITED_BALANCES_ACCOUNT_CODE,
  PROMO_EXPENSE_ACCOUNT_CODE,
  TAX_PAYABLE_ACCOUNT_CODE,
} from './ledger.types.js';

export type SystemAccountKind = 'revenue' | 'expense' | 'liability' | 'clearing';

/**
 * Non-wallet, non-bank ledger accounts (stored in `RevenueAccount`, distinguished by `kind`).
 * All are credit-normal in `signedDeltaForLine`: an expense/clearing account therefore
 * carries a negative cached balance — that is expected, not drift.
 */
export const SYSTEM_LEDGER_ACCOUNTS: readonly { code: string; name: string; kind: SystemAccountKind }[] = [
  { code: DEFAULT_REVENUE_ACCOUNT_CODE, name: 'Swap Fees', kind: 'revenue' },
  { code: TAX_PAYABLE_ACCOUNT_CODE, name: 'VAT Payable', kind: 'liability' },
  { code: PROMO_EXPENSE_ACCOUNT_CODE, name: 'Top-up Promotions', kind: 'expense' },
  { code: FORFEITED_BALANCES_ACCOUNT_CODE, name: 'Forfeited Balances', kind: 'revenue' },
  { code: COMPANY_FLOAT_SOURCE_REVENUE_CODE, name: 'Bank Deposits Clearing', kind: 'clearing' },
];

/** Creates missing system accounts and corrects their `kind`. Idempotent. */
export async function ensureSystemLedgerAccounts(client: typeof Db): Promise<string[]> {
  const created: string[] = [];
  for (const account of SYSTEM_LEDGER_ACCOUNTS) {
    const existing = await client.orm.public.RevenueAccount.where({ code: account.code }).first();
    if (!existing) {
      await client.orm.public.RevenueAccount.create({
        code: account.code,
        name: account.name,
        kind: account.kind,
        currency: DEFAULT_CURRENCY,
        balance: '0.00',
      });
      created.push(account.code);
    } else if (existing.kind !== account.kind) {
      await client.orm.public.RevenueAccount.where({ id: existing.id }).update({ kind: account.kind });
    }
  }
  return created;
}

/** Receipt numbering row; created up-front so issuing a receipt never has to insert under contention. */
export async function ensureReceiptSequence(client: typeof Db): Promise<void> {
  const row = await client.orm.public.ReceiptSequence.first({ id: 1 });
  if (!row) {
    await client.orm.public.ReceiptSequence.create({
      id: 1,
      prefix: process.env['RECEIPT_PREFIX'] ?? 'TU',
      lastValue: 0,
    });
  }
}

@Injectable()
export class SystemLedgerAccountsSeed implements OnModuleInit {
  private readonly logger = new Logger(SystemLedgerAccountsSeed.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    if (!process.env['DATABASE_URL']) {
      return;
    }
    await ensureReceiptSequence(this.prisma.db);
    const created = await ensureSystemLedgerAccounts(this.prisma.db);
    if (created.length > 0) {
      this.logger.log(`Created system ledger accounts: ${created.join(', ')}`);
    }
  }
}
