#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/47fa4af515d421494d89cc21f03af5fff84f0cddeaf88120383f2b840d1e0645/contract';
import endContract from '../../snapshots/47fa4af515d421494d89cc21f03af5fff84f0cddeaf88120383f2b840d1e0645/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/a05f427ecc296a79bf5c76f5ec0fab263f1f4fc60abd3eaa64b23f03d7479168/contract';
import startContract from '../../snapshots/a05f427ecc296a79bf5c76f5ec0fab263f1f4fc60abd3eaa64b23f03d7479168/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropIndex({ schema: 'public', table: 'Bike', index: 'Bike_userId_idx_a489d58a' }),
      this.addUnique({
        schema: 'public',
        table: 'Bike',
        constraint: 'Bike_userId_key',
        columns: ['userId'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
