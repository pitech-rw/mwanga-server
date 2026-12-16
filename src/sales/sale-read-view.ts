import { addMonthsUtc, buildInstalmentSchedule, saleArrears, type SaleArrears, type ScheduledInstalment } from './sale-schedule.js';
import type { InventoryMovement, Sale, SalePayment } from '../prisma/types.js';

/** A sale row with the relations `SalesService.saleQuery` loads. */
export type SaleRow = Sale & {
  owner: {
    id: number;
    name: string;
    phone: string | null;
    email: string | null;
    userId: number | null;
    isRider: boolean;
    status: string;
  } | null;
  bike: {
    id: number;
    plateNumber: string | null;
    serialNumber: string | null;
    chassisNumber: string | null;
    model: string;
    status: string;
  } | null;
  salesManager: { id: number; username: string; firstName: string; lastName: string } | null;
  rider: { id: number; username: string; firstName: string; lastName: string; type: string } | null;
  payments: SalePayment[];
};

export type SaleListView = Omit<SaleRow, 'payments' | 'idempotencyKey'> & {
  /** The buyer rides this bike themselves (owner-operator). */
  buyerRides: boolean;
  warrantyEndsAt: Date | null;
  arrears: SaleArrears;
};

export type SaleDetailView = SaleListView & {
  payments: Omit<SalePayment, 'idempotencyKey'>[];
  schedule: ScheduledInstalment[];
  /** Inventory movements produced by the handover (`issue_to_owner`, pack issue, rider). */
  movements: InventoryMovement[];
};

export function toSaleListView(row: SaleRow, asOf: Date): SaleListView {
  const { payments: _payments, idempotencyKey: _key, ...sale } = row;
  return {
    ...sale,
    buyerRides: sale.riderUserId != null && sale.riderUserId === sale.owner?.userId,
    warrantyEndsAt:
      sale.handedOverAt && sale.warrantyMonths != null ? addMonthsUtc(sale.handedOverAt, sale.warrantyMonths) : null,
    arrears: saleArrears(sale, asOf),
  };
}

export function toSaleDetailView(row: SaleRow, movements: InventoryMovement[], asOf: Date): SaleDetailView {
  return {
    ...toSaleListView(row, asOf),
    payments: [...row.payments]
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id - b.id)
      .map(({ idempotencyKey: _key, ...payment }) => payment),
    schedule: buildInstalmentSchedule(row),
    movements,
  };
}
