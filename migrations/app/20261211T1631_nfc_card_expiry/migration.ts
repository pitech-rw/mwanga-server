#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/2cb9a63d1cca62f817c130db7ceff3c71e94214da3ba413a88dd16e05593dd36/contract';
import endContract from '../../snapshots/2cb9a63d1cca62f817c130db7ceff3c71e94214da3ba413a88dd16e05593dd36/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/47fa4af515d421494d89cc21f03af5fff84f0cddeaf88120383f2b840d1e0645/contract';
import startContract from '../../snapshots/47fa4af515d421494d89cc21f03af5fff84f0cddeaf88120383f2b840d1e0645/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, rawSql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'NfcCard',
        column: col('expiresAt', 'timestamptz(3)', {
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
        }),
      }),
      rawSql({
        id: 'data_migration.nfc_card_status_active_or_blocked',
        label: 'Card status is active or blocked; anything else becomes blocked',
        operationClass: 'data',
        target: { id: 'postgres', details: { schema: 'public', objectType: 'table', name: 'NfcCard' } },
        precheck: [],
        postcheck: [],
        execute: [
          {
            description: 'Set non-active card statuses to blocked',
            sql: `UPDATE "public"."NfcCard" SET "status" = 'blocked' WHERE "status" <> 'active'`,
          },
        ],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
