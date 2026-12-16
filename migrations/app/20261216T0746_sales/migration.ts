#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/117df5d88d03e6190086c0e0f2bc2f1ee993f86ab01c703b40ef0b6f234a897b/contract';
import startContract from '../../snapshots/117df5d88d03e6190086c0e0f2bc2f1ee993f86ab01c703b40ef0b6f234a897b/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/841216967c41ef6879e61cfa9e1a822b1e76d45661deeaf2dd776fad8d403e74/contract';
import endContract from '../../snapshots/841216967c41ef6879e61cfa9e1a822b1e76d45661deeaf2dd776fad8d403e74/contract.json' with { type: 'json' };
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

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropCheckConstraint({
        schema: 'public',
        table: 'LedgerTransaction',
        constraint: 'LedgerTransaction_kind_check_be9ecc9c',
      }),
      this.dropCheckConstraint({
        schema: 'public',
        table: 'User',
        constraint: 'User_type_check_e9f15815',
      }),
      this.createTable({
        schema: 'public',
        table: 'Sale',
        columns: [
          col('amountPaid', 'numeric(10,2)', {
            notNull: true,
            default: lit('0.00'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
          }),
          col('bikeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('cancelReason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('cancelledAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('currency', 'text', {
            notNull: true,
            default: lit('USD'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('depositAmount', 'numeric(10,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
          }),
          col('discountAmount', 'numeric(10,2)', {
            notNull: true,
            default: lit('0.00'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
          }),
          col('firstDueDate', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('handedOverAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('idempotencyKey', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('instalmentAmount', 'numeric(10,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
          }),
          col('instalmentCount', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('instalmentFrequency', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('listPrice', 'numeric(10,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
          }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('ownerId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('paidOffAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('paymentPlan', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('riderUserId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('saleNumber', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('salesManagerId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('reserved'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('totalPrice', 'numeric(10,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('warrantyMonths', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Sale_instalmentFrequency_check_9dce493a',
            sql`"instalmentFrequency" IN ('daily', 'weekly', 'monthly')`,
          ),
          checkExpression(
            'Sale_paymentPlan_check_7880f350',
            sql`"paymentPlan" IN ('full', 'instalment')`,
          ),
          checkExpression(
            'Sale_status_check_4bc50b34',
            sql`"status" IN ('reserved', 'delivered', 'paid_off', 'cancelled')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'SalePayment',
        columns: [
          col('amount', 'numeric(10,2)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 10, scale: 2 } },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('idempotencyKey', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('kind', 'text', {
            notNull: true,
            default: lit('payment'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('ledgerTransactionId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('method', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('receivedById', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('reference', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('saleId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('SalePayment_kind_check_37ce4c72', sql`"kind" IN ('payment', 'refund')`),
          checkExpression(
            'SalePayment_method_check_bcc64c07',
            sql`"method" IN ('cash', 'mobile_money', 'bank_transfer', 'wallet')`,
          ),
        ],
      }),
      this.addColumn({
        schema: 'public',
        table: 'InventoryMovement',
        column: col('saleId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'LedgerTransaction',
        constraint: 'LedgerTransaction_kind_check_36f0de27',
        expression: sql`"kind" IN ('float_topup', 'agent_topup', 'swap_fee', 'swap_refund', 'forfeiture', 'adjustment', 'bike_sale_payment', 'bike_sale_refund')`,
      }),
      this.addUnique({
        schema: 'public',
        table: 'Sale',
        constraint: 'Sale_saleNumber_key',
        columns: ['saleNumber'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Sale',
        constraint: 'Sale_idempotencyKey_key',
        columns: ['idempotencyKey'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'SalePayment',
        constraint: 'SalePayment_ledgerTransactionId_key',
        columns: ['ledgerTransactionId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'SalePayment',
        constraint: 'SalePayment_idempotencyKey_key',
        columns: ['idempotencyKey'],
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'User',
        constraint: 'User_type_check_db1d5760',
        expression: sql`"type" IN ('admin', 'office', 'office_manager', 'swapper', 'agent', 'owner', 'rider', 'viewer', 'sales_manager')`,
      }),
      this.createIndex({
        schema: 'public',
        table: 'InventoryMovement',
        index: 'InventoryMovement_saleId_idx_b4c0fb73',
        columns: ['saleId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Sale',
        index: 'Sale_bikeId_idx_a4008bfd',
        columns: ['bikeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Sale',
        index: 'Sale_ownerId_idx_e2d0c1ef',
        columns: ['ownerId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Sale',
        index: 'Sale_riderUserId_idx_22e5177d',
        columns: ['riderUserId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Sale',
        index: 'Sale_salesManagerId_idx_9b84a53a',
        columns: ['salesManagerId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'SalePayment',
        index: 'SalePayment_receivedById_idx_78db0ce0',
        columns: ['receivedById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'SalePayment',
        index: 'SalePayment_saleId_idx_b4c0fb73',
        columns: ['saleId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Sale',
        foreignKey: {
          name: 'Sale_ownerId_fkey',
          columns: ['ownerId'],
          references: { schema: 'public', table: 'Owner', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Sale',
        foreignKey: {
          name: 'Sale_bikeId_fkey',
          columns: ['bikeId'],
          references: { schema: 'public', table: 'Bike', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Sale',
        foreignKey: {
          name: 'Sale_salesManagerId_fkey',
          columns: ['salesManagerId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Sale',
        foreignKey: {
          name: 'Sale_riderUserId_fkey',
          columns: ['riderUserId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'InventoryMovement',
        foreignKey: {
          name: 'InventoryMovement_saleId_fkey',
          columns: ['saleId'],
          references: { schema: 'public', table: 'Sale', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'SalePayment',
        foreignKey: {
          name: 'SalePayment_saleId_fkey',
          columns: ['saleId'],
          references: { schema: 'public', table: 'Sale', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'SalePayment',
        foreignKey: {
          name: 'SalePayment_ledgerTransactionId_fkey',
          columns: ['ledgerTransactionId'],
          references: { schema: 'public', table: 'LedgerTransaction', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'SalePayment',
        foreignKey: {
          name: 'SalePayment_receivedById_fkey',
          columns: ['receivedById'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
