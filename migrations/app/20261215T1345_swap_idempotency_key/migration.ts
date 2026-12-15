#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/12f96a217e29795ffe5fd75a44dd14c688cccda1bd6348bc2b0c6820a338d8ee/contract';
import startContract from '../../snapshots/12f96a217e29795ffe5fd75a44dd14c688cccda1bd6348bc2b0c6820a338d8ee/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/d2df5762e7403e00bae2f6dc4776f3144ff6de55575fa3afcd91f129398feadf/contract';
import endContract from '../../snapshots/d2df5762e7403e00bae2f6dc4776f3144ff6de55575fa3afcd91f129398feadf/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'SwapTransaction',
        column: col('idempotencyKey', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'SwapTransaction',
        constraint: 'SwapTransaction_idempotencyKey_key',
        columns: ['idempotencyKey'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
