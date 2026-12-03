import { apiBadRequest } from '../errors/api-error.js';
import { InventoryCodes } from '../errors/codes.js';
import type { InventoryTx } from '../inventory/inventory-lifecycle.js';

export async function assertActiveWarehouse(
  tx: InventoryTx,
  warehouseId: number,
): Promise<void> {
  const warehouse = await tx.orm.public.Warehouse.first({ id: warehouseId });
  if (!warehouse) {
    apiBadRequest(InventoryCodes.warehouseNotFound, { params: { warehouseId } });
  }
  if (warehouse.status !== 'active') {
    apiBadRequest(InventoryCodes.warehouseInactive, { params: { warehouseId } });
  }
}

/** Resolves an explicit warehouse or the default active site for automatic stock sync. */
export async function resolveInventoryWarehouseId(
  tx: InventoryTx,
  warehouseId?: number,
): Promise<number> {
  if (warehouseId != null) {
    await assertActiveWarehouse(tx, warehouseId);
    return warehouseId;
  }

  const warehouse = await tx.orm.public.Warehouse.where({ status: 'active' }).first();
  if (!warehouse) {
    apiBadRequest(InventoryCodes.warehouseNotFound);
  }

  return warehouse.id;
}