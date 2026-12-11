#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/12f96a217e29795ffe5fd75a44dd14c688cccda1bd6348bc2b0c6820a338d8ee/contract';
import endContract from '../../snapshots/12f96a217e29795ffe5fd75a44dd14c688cccda1bd6348bc2b0c6820a338d8ee/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/2cb9a63d1cca62f817c130db7ceff3c71e94214da3ba413a88dd16e05593dd36/contract';
import startContract from '../../snapshots/2cb9a63d1cca62f817c130db7ceff3c71e94214da3ba413a88dd16e05593dd36/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, rawSql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Owner',
        column: col('isRider', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      rawSql({
        id: 'data_migration.owner_is_rider_backfill',
        label: 'Owners already on a bike or holding an NFC card are owners who ride',
        operationClass: 'data',
        target: { id: 'postgres', details: { schema: 'public', objectType: 'table', name: 'Owner' } },
        precheck: [],
        postcheck: [],
        execute: [
          {
            description: 'Mark owners whose sign-in account rides one of their bikes or holds a card',
            sql: `UPDATE "public"."Owner" o SET "isRider" = true
WHERE o."userId" IS NOT NULL
  AND (
    EXISTS (SELECT 1 FROM "public"."Bike" b WHERE b."userId" = o."userId")
    OR EXISTS (SELECT 1 FROM "public"."NfcCard" c WHERE c."userId" = o."userId")
  )`,
          },
        ],
      }),
      rawSql({
        id: 'data_migration.office_users_write',
        label: 'Office role may edit users (profile step of rider/owner/agent registration)',
        operationClass: 'data',
        target: { id: 'postgres', details: { schema: 'public', objectType: 'table', name: 'Permission' } },
        precheck: [],
        postcheck: [],
        execute: [
          {
            // Only roles that already have permission rows: startup bootstrap fills a role only while it
            // has none, so inserting into an empty role would block the rest of its defaults.
            description: 'Grant users:write to an existing, already-seeded office role',
            sql: `INSERT INTO "public"."Permission" ("name", "roleId")
SELECT 'users:write', r."id" FROM "public"."Role" r
WHERE r."name" = 'office'
  AND EXISTS (SELECT 1 FROM "public"."Permission" p WHERE p."roleId" = r."id")
ON CONFLICT ("roleId", "name") DO NOTHING`,
          },
        ],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
