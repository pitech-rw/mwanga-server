#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/71ad1981f8db0d6b27e4665e73be8fb01b10f436d373d4f4887ded0b50121748/contract';
import startContract from '../../snapshots/71ad1981f8db0d6b27e4665e73be8fb01b10f436d373d4f4887ded0b50121748/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/f809dec2a3cf9aea16a1f6a3021fea51b971ff7fad8520461e49254354cc479e/contract';
import endContract from '../../snapshots/f809dec2a3cf9aea16a1f6a3021fea51b971ff7fad8520461e49254354cc479e/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'LedgerTransaction',
        column: col('fundingMethod', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'LedgerTransaction',
        column: col('payerPhone', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'LedgerTransaction',
        constraint: 'LedgerTransaction_fundingMethod_check_f51db584',
        expression: sql`"fundingMethod" IN ('bank_transfer', 'mobile_money', 'cash')`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
