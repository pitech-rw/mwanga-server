#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/6d82f5bbb72f6e4de8f11ea034d58b270134263fc1f1aa37d0c294370b35c896/contract';
import endContract from '../../snapshots/6d82f5bbb72f6e4de8f11ea034d58b270134263fc1f1aa37d0c294370b35c896/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/eba9ccb69146c3c18c0b8f9c22f724cfa6e95882c1dd2c90decf8d9a35490546/contract';
import startContract from '../../snapshots/eba9ccb69146c3c18c0b8f9c22f724cfa6e95882c1dd2c90decf8d9a35490546/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, rawSql } from '@prisma/orm-postgres/migration';

const ledgerTarget = {
  id: 'postgres',
  details: { schema: 'public', objectType: 'table', name: 'LedgerTransaction' },
} as const;

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'LedgerTransaction',
        column: col('reversesTransactionId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'LedgerTransaction',
        column: col('reference', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      rawSql({
        id: 'data_migration.ledger_reference_backfill',
        label: 'Give every existing ledger transaction an ltx_<ULID> reference',
        operationClass: 'data',
        target: ledgerTarget,
        precheck: [],
        postcheck: [],
        execute: [
          {
            // Same shape as newLedgerReference() in src/ledger/ledger-reference.ts: 10 Crockford base32
            // characters of createdAt in ms, then 16 of 80 random bits (two 40-bit halves of a v4 UUID's
            // random hex, which never includes its version digit).
            description: 'Encode createdAt and 80 random bits as a ULID per row',
            sql: `WITH src AS (
  SELECT t."id",
         floor(extract(epoch FROM t."createdAt") * 1000)::bigint AS ms,
         ('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))::bit(40)::bigint AS hi,
         ('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))::bit(40)::bigint AS lo
  FROM "public"."LedgerTransaction" t
  WHERE t."reference" IS NULL
),
enc AS (
  SELECT src."id",
         string_agg(
           substr('0123456789ABCDEFGHJKMNPQRSTVWXYZ', ((p.v >> (5 * (p.n - 1 - g.i))) & 31)::int + 1, 1),
           '' ORDER BY p.ord, g.i
         ) AS body
  FROM src
  CROSS JOIN LATERAL (VALUES (1, src.ms, 10), (2, src.hi, 8), (3, src.lo, 8)) AS p(ord, v, n)
  CROSS JOIN LATERAL generate_series(0, p.n - 1) AS g(i)
  GROUP BY src."id"
)
UPDATE "public"."LedgerTransaction" t
SET "reference" = 'ltx_' || enc.body
FROM enc
WHERE enc."id" = t."id"`,
          },
        ],
      }),
      this.setNotNull({ schema: 'public', table: 'LedgerTransaction', column: 'reference' }),
      rawSql({
        id: 'data_migration.ledger_external_reference_cleanup',
        label: 'Keep only counterparty references in externalReference',
        operationClass: 'data',
        target: ledgerTarget,
        precheck: [],
        postcheck: [],
        execute: [
          {
            description: 'Turn refund-of-<id> into a link to the reversed transaction',
            sql: `UPDATE "public"."LedgerTransaction" t
SET "reversesTransactionId" = substring(t."externalReference" FROM '^refund-of-(\\d+)$')::int,
    "externalReference" = NULL
WHERE t."kind" IN ('swap_refund', 'bike_sale_refund')
  AND t."externalReference" ~ '^refund-of-\\d+$'
  AND EXISTS (
    SELECT 1 FROM "public"."LedgerTransaction" o
    WHERE o."id" = substring(t."externalReference" FROM '^refund-of-(\\d+)$')::int
  )`,
          },
          {
            description: 'Drop the generated forfeit-wallet-<id>-<ms> reference',
            sql: `UPDATE "public"."LedgerTransaction"
SET "externalReference" = NULL
WHERE "kind" = 'forfeiture' AND "externalReference" ~ '^forfeit-wallet-\\d+-\\d+$'`,
          },
          {
            description: 'Point swap payment references at the ledger reference instead of LTX-<id>',
            sql: `UPDATE "public"."SwapTransaction" s
SET "paymentReference" = lt."reference"
FROM "public"."LedgerTransaction" lt
WHERE s."paymentReference" ~ '^LTX-\\d+$'
  AND lt."id" = substring(s."paymentReference" FROM '^LTX-(\\d+)$')::int`,
          },
        ],
      }),
      this.addColumn({
        schema: 'public',
        table: 'ReceiptSequence',
        column: col('year', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      rawSql({
        id: 'data_migration.receipt_sequence_year_backfill',
        label: 'Record the year each document counter last issued a number in',
        operationClass: 'data',
        target: { id: 'postgres', details: { schema: 'public', objectType: 'table', name: 'ReceiptSequence' } },
        precheck: [],
        postcheck: [],
        execute: [
          {
            // From the numbers actually issued, not now(): run in January, the counter must still restart.
            description: 'Year of the latest TU-/SL- number per series, else the current Kigali year',
            sql: `UPDATE "public"."ReceiptSequence" rs
SET "year" = COALESCE(
  CASE rs."id"
    WHEN 1 THEN (SELECT max(substring(r."receiptNumber" FROM '-(\\d{4})-\\d+$')::int) FROM "public"."AgentTopUpReceipt" r)
    WHEN 2 THEN (SELECT max(substring(s."saleNumber" FROM '-(\\d{4})-\\d+$')::int) FROM "public"."Sale" s)
  END,
  extract(year FROM now() AT TIME ZONE 'Africa/Kigali')::int
)
WHERE rs."year" IS NULL`,
          },
        ],
      }),
      this.setNotNull({ schema: 'public', table: 'ReceiptSequence', column: 'year' }),
      this.addUnique({
        schema: 'public',
        table: 'LedgerTransaction',
        constraint: 'LedgerTransaction_reference_key',
        columns: ['reference'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'LedgerTransaction',
        constraint: 'LedgerTransaction_reversesTransactionId_key',
        columns: ['reversesTransactionId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'LedgerTransaction',
        foreignKey: {
          name: 'LedgerTransaction_reversesTransactionId_fkey',
          columns: ['reversesTransactionId'],
          references: { schema: 'public', table: 'LedgerTransaction', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
