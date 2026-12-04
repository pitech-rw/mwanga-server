#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/7fb6e28f9ae842da4a09a936a7dc9f48004ca032ff5e8b24be00d462e35a485b/contract';
import endContract from '../../snapshots/7fb6e28f9ae842da4a09a936a7dc9f48004ca032ff5e8b24be00d462e35a485b/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/f809dec2a3cf9aea16a1f6a3021fea51b971ff7fad8520461e49254354cc479e/contract';
import startContract from '../../snapshots/f809dec2a3cf9aea16a1f6a3021fea51b971ff7fad8520461e49254354cc479e/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, rawSql, sql } from '@prisma/orm-postgres/migration';

function bikeStatusRemapOp(
  id: string,
  label: string,
  sqlStatement: string,
): ReturnType<typeof rawSql> {
  return rawSql({
    id,
    label,
    operationClass: 'data',
    target: { id: 'postgres' },
    precheck: [],
    execute: [{ description: label, sql: sqlStatement }],
    postcheck: [],
  });
}

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.replaceStoredValue({
        schema: 'public',
        table: 'Bike',
        column: 'status',
        from: 'inactive',
        to: 'available',
        codecRef: { codecId: 'pg/text@1' },
      }),
      bikeStatusRemapOp(
        'data_migration.bike_status_assign_active_riders',
        'Set bike status to active when a rider is assigned',
        `UPDATE "public"."Bike" SET "status" = 'active' WHERE "userId" IS NOT NULL`,
      ),
      bikeStatusRemapOp(
        'data_migration.bike_status_assign_reserved_owners',
        'Set bike status to reserved when assigned to an owner without a rider',
        `UPDATE "public"."Bike" SET "status" = 'reserved' WHERE "ownerId" IS NOT NULL AND "userId" IS NULL`,
      ),
      bikeStatusRemapOp(
        'data_migration.bike_status_available_stock',
        'Set unassigned bikes to available (warehouse / for sale)',
        `UPDATE "public"."Bike" SET "status" = 'available' WHERE "userId" IS NULL AND "ownerId" IS NULL AND "status" = 'active'`,
      ),
      this.setDefault({
        schema: 'public',
        table: 'Bike',
        column: col('status', 'text', {
          default: lit('available'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Bike',
        constraint: 'Bike_status_check_ce8cefb2',
        expression: sql`"status" IN ('available', 'reserved', 'active')`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
