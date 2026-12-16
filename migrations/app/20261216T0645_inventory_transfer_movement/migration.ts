#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/117df5d88d03e6190086c0e0f2bc2f1ee993f86ab01c703b40ef0b6f234a897b/contract';
import endContract from '../../snapshots/117df5d88d03e6190086c0e0f2bc2f1ee993f86ab01c703b40ef0b6f234a897b/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/d2df5762e7403e00bae2f6dc4776f3144ff6de55575fa3afcd91f129398feadf/contract';
import startContract from '../../snapshots/d2df5762e7403e00bae2f6dc4776f3144ff6de55575fa3afcd91f129398feadf/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropCheckConstraint({
        schema: 'public',
        table: 'InventoryMovement',
        constraint: 'InventoryMovement_kind_check_b69a5042',
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'InventoryMovement',
        constraint: 'InventoryMovement_kind_check_12619185',
        expression: sql`"kind" IN ('receive', 'issue_to_owner', 'issue_to_station', 'issue_to_bike', 'return_to_stock', 'adjust', 'transfer')`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
