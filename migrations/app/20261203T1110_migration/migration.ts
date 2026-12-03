#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/2eb350cb953a12c33ad036af920f172e33e5e3c450f8ac229673e668fbdb0fc8/contract';
import startContract from '../../snapshots/2eb350cb953a12c33ad036af920f172e33e5e3c450f8ac229673e668fbdb0fc8/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/71ad1981f8db0d6b27e4665e73be8fb01b10f436d373d4f4887ded0b50121748/contract';
import endContract from '../../snapshots/71ad1981f8db0d6b27e4665e73be8fb01b10f436d373d4f4887ded0b50121748/contract.json' with { type: 'json' };
import type { NamespaceId } from '@prisma/orm-postgres/contract-types';
import type { SqlMigrationPlanOperation } from '@prisma/orm-postgres/family/control';
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';
import type { PostgresPlanTargetDetails } from '@prisma/orm-postgres/target/planner-target-details';

const PUBLIC_SCHEMA = 'public' as NamespaceId;

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations(): Array<Promise<SqlMigrationPlanOperation<PostgresPlanTargetDetails>>> {
    return [
      this.dropCheckConstraint({
        schema: 'public',
        table: 'Battery',
        constraint: 'Battery_status_check_2185796a',
      }),
      this.createTable({
        schema: 'public',
        table: 'Warehouse',
        columns: [
          col('address', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('code', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('latitude', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('longitude', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('phone', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('active'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Warehouse_status_check_11063666',
            sql`"status" IN ('active', 'inactive')`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Warehouse',
        constraint: 'Warehouse_code_key',
        columns: ['code'],
      }),
      this.addColumn({
        schema: 'public',
        table: 'InventoryMovement',
        column: col('warehouseId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addRequiredColumnToEmptyTable({
        schema: 'public',
        table: 'InventoryItem',
        column: 'warehouseId',
        type: 'int4',
      }),
      this.removeStoredValue({
        schema: 'public',
        table: 'Battery',
        column: 'status',
        value: 'warehouse',
        codecRef: { codecId: 'pg/text@1' },
        enumValue: {
          namespaceId: PUBLIC_SCHEMA,
          enum: 'BatteryStatus',
          member: 'warehouse',
        },
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Battery',
        constraint: 'Battery_status_check_d1516b84',
        expression: sql`"status" IN ('offline', 'available', 'charging', 'in_use', 'faulty')`,
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryItem',
        index: 'InventoryItem_warehouseId_idx_8ff93e70',
        columns: ['warehouseId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryMovement',
        index: 'InventoryMovement_warehouseId_idx_8ff93e70',
        columns: ['warehouseId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryItem',
        foreignKey: {
          name: 'InventoryItem_warehouseId_fkey',
          columns: ['warehouseId'],
          references: { schema: 'public', table: 'Warehouse', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryMovement',
        foreignKey: {
          name: 'InventoryMovement_warehouseId_fkey',
          columns: ['warehouseId'],
          references: { schema: 'public', table: 'Warehouse', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);