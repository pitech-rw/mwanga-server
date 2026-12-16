#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/0d2115286f9f0125c8670cb2b252826295a94b57d8f8539c2520eecfe37e1c96/contract';
import startContract from '../../snapshots/0d2115286f9f0125c8670cb2b252826295a94b57d8f8539c2520eecfe37e1c96/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/eba9ccb69146c3c18c0b8f9c22f724cfa6e95882c1dd2c90decf8d9a35490546/contract';
import endContract from '../../snapshots/eba9ccb69146c3c18c0b8f9c22f724cfa6e95882c1dd2c90decf8d9a35490546/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropCheckConstraint({
        schema: 'public',
        table: 'LedgerTransaction',
        constraint: 'LedgerTransaction_kind_check_36f0de27',
      }),
      this.addColumn({
        schema: 'public',
        table: 'AgentTopUpReceipt',
        column: col('commissionAmount', 'numeric(10,2)', {
          notNull: true,
          default: lit('0.00'),
          codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'AgentTopUpReceipt',
        column: col('commissionRateBps', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'LedgerTransaction',
        constraint: 'LedgerTransaction_kind_check_0fa80813',
        expression: sql`"kind" IN ('float_topup', 'agent_topup', 'swap_fee', 'swap_refund', 'forfeiture', 'adjustment', 'bike_sale_payment', 'bike_sale_refund', 'agent_commission')`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
