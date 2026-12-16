#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/0d2115286f9f0125c8670cb2b252826295a94b57d8f8539c2520eecfe37e1c96/contract';
import endContract from '../../snapshots/0d2115286f9f0125c8670cb2b252826295a94b57d8f8539c2520eecfe37e1c96/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/841216967c41ef6879e61cfa9e1a822b1e76d45661deeaf2dd776fad8d403e74/contract';
import startContract from '../../snapshots/841216967c41ef6879e61cfa9e1a822b1e76d45661deeaf2dd776fad8d403e74/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropNotNull({ schema: 'public', table: 'Bike', column: 'plateNumber' }),
      this.dropNotNull({ schema: 'public', table: 'Bike', column: 'serialNumber' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
