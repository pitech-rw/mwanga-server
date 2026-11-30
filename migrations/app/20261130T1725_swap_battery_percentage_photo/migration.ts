#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/47fbed6280cce521a55ff31628e00e5c780b15f03cd679c33f41be126120e23b/contract';
import endContract from '../../snapshots/47fbed6280cce521a55ff31628e00e5c780b15f03cd679c33f41be126120e23b/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/687828f38c41b25f5f6b2a6ab34940aaa7a240978f4c4b5e9af0fd43a9cc3f4a/contract';
import startContract from '../../snapshots/687828f38c41b25f5f6b2a6ab34940aaa7a240978f4c4b5e9af0fd43a9cc3f4a/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'SwapTransaction',
        column: col('batteryPercentagePhotoUrl', 'text', {
          notNull: true,
          default: lit(''),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
