#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/3d8daf7c4544ce1baea5d2a319040726d2d1f60ff2475f9816a65dc15564014f/contract';
import endContract from '../../snapshots/3d8daf7c4544ce1baea5d2a319040726d2d1f60ff2475f9816a65dc15564014f/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/6d82f5bbb72f6e4de8f11ea034d58b270134263fc1f1aa37d0c294370b35c896/contract';
import startContract from '../../snapshots/6d82f5bbb72f6e4de8f11ea034d58b270134263fc1f1aa37d0c294370b35c896/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createIndex({
        schema: 'public',
        table: 'AgentTopUpReceipt',
        index: 'AgentTopUpReceipt_createdAt_idx_9575dbd7',
        columns: ['createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LedgerTransaction',
        index: 'LedgerTransaction_kind_createdAt_idx_a3b548ae',
        columns: ['kind', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'SwapTransaction',
        index: 'SwapTransaction_cancelledAt_idx_50156873',
        columns: ['cancelledAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'SwapTransaction',
        index: 'SwapTransaction_completedAt_idx_1f655b9e',
        columns: ['completedAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'SwapTransaction',
        index: 'SwapTransaction_failedAt_idx_822c58f0',
        columns: ['failedAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'SwapTransaction',
        index: 'SwapTransaction_status_idx_e98638ab',
        columns: ['status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'SwapTransaction',
        index: 'SwapTransaction_userId_completedAt_idx_97946ef5',
        columns: ['userId', 'completedAt'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
