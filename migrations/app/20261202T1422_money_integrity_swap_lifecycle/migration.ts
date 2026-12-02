#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/2eb350cb953a12c33ad036af920f172e33e5e3c450f8ac229673e668fbdb0fc8/contract';
import endContract from '../../snapshots/2eb350cb953a12c33ad036af920f172e33e5e3c450f8ac229673e668fbdb0fc8/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/47fbed6280cce521a55ff31628e00e5c780b15f03cd679c33f41be126120e23b/contract';
import startContract from '../../snapshots/47fbed6280cce521a55ff31628e00e5c780b15f03cd679c33f41be126120e23b/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropTable({ schema: 'public', table: 'LedgerEntry' }),
      this.dropCheckConstraint({
        schema: 'public',
        table: 'LedgerTransaction',
        constraint: 'LedgerTransaction_kind_check_94869199',
      }),
      this.dropCheckConstraint({
        schema: 'public',
        table: 'SwapTransaction',
        constraint: 'SwapTransaction_status_check_eb88f4d7',
      }),
      this.dropColumn({ schema: 'public', table: 'SwapTransaction', column: 'collectedAt' }),
      this.dropColumn({ schema: 'public', table: 'SwapTransaction', column: 'installedAt' }),
      this.addColumn({
        schema: 'public',
        table: 'AgentTopUpReceipt',
        column: col('ownerId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'RevenueAccount',
        column: col('kind', 'text', {
          notNull: true,
          default: lit('revenue'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'SwapTransaction',
        column: col('fullBatteryFee', 'numeric(10,2)', {
          codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'SwapTransaction',
        column: col('incomingSoc', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'SwapTransaction',
        column: col('outgoingSoc', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.dropNotNull({ schema: 'public', table: 'AgentTopUpReceipt', column: 'riderUserId' }),
      // Lifecycle simplified: in-flight 'collected' swaps are pre-payment and resume from 'assigned'.
      this.replaceStoredValue({
        schema: 'public',
        table: 'SwapTransaction',
        column: 'status',
        from: 'collected',
        to: 'assigned',
        codecRef: { codecId: 'pg/text@1' },
      }),
      // Lifecycle simplified: in-flight 'installed' swaps are pre-payment and resume from 'assigned'.
      this.replaceStoredValue({
        schema: 'public',
        table: 'SwapTransaction',
        column: 'status',
        from: 'installed',
        to: 'assigned',
        codecRef: { codecId: 'pg/text@1' },
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'LedgerTransaction',
        constraint: 'LedgerTransaction_kind_check_be9ecc9c',
        expression: sql`"kind" IN ('float_topup', 'agent_topup', 'swap_fee', 'swap_refund', 'forfeiture', 'adjustment')`,
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'SwapTransaction',
        constraint: 'SwapTransaction_status_check_76070073',
        expression: sql`"status" IN ('initiated', 'assigned', 'completed', 'failed', 'cancelled', 'reversed')`,
      }),
      // Money integrity guards (previously "enforced in app logic").
      this.addCheckConstraint({
        schema: 'public',
        table: 'Wallet',
        constraint: 'Wallet_balance_non_negative',
        expression: sql`"balance" >= 0`,
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Wallet',
        constraint: 'Wallet_single_holder',
        expression: sql`num_nonnulls("ownerId", "userId", "agentId") = 1`,
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'CompanyAccount',
        constraint: 'CompanyAccount_balance_non_negative',
        expression: sql`"balance" >= 0`,
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'LedgerLine',
        constraint: 'LedgerLine_single_account',
        expression: sql`num_nonnulls("companyAccountId", "walletId", "revenueAccountId") = 1`,
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'LedgerLine',
        constraint: 'LedgerLine_amount_positive',
        expression: sql`"amount" > 0`,
      }),
      this.createIndex({
        schema: 'public',
        table: 'AgentTopUpReceipt',
        index: 'AgentTopUpReceipt_ownerId_idx_e2d0c1ef',
        columns: ['ownerId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AgentTopUpReceipt',
        foreignKey: {
          name: 'AgentTopUpReceipt_ownerId_fkey',
          columns: ['ownerId'],
          references: { schema: 'public', table: 'Owner', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
