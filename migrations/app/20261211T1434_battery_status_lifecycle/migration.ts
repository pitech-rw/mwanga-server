#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/7fb6e28f9ae842da4a09a936a7dc9f48004ca032ff5e8b24be00d462e35a485b/contract';
import startContract from '../../snapshots/7fb6e28f9ae842da4a09a936a7dc9f48004ca032ff5e8b24be00d462e35a485b/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/a05f427ecc296a79bf5c76f5ec0fab263f1f4fc60abd3eaa64b23f03d7479168/contract';
import endContract from '../../snapshots/a05f427ecc296a79bf5c76f5ec0fab263f1f4fc60abd3eaa64b23f03d7479168/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropCheckConstraint({
        schema: 'public',
        table: 'Battery',
        constraint: 'Battery_status_check_d1516b84',
      }),
      this.replaceStoredValue({
        schema: 'public',
        table: 'Battery',
        column: 'status',
        from: 'offline',
        to: 'grounded',
        codecRef: { codecId: 'pg/text@1' },
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Battery',
        constraint: 'Battery_status_check_eb142d50',
        expression: sql`"status" IN ('available', 'charging', 'in_use', 'faulty', 'grounded', 'maintenance', 'retired')`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
