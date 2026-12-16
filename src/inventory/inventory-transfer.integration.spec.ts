import '../load-env.js';
import { HttpException } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { BATTERY_STATUS_IN_STOCK } from '../batteries/battery-status.js';
import { db } from '../prisma/db.js';
import { PrismaService } from '../prisma.service.js';
import { InventoryService } from './inventory.service.js';

const errorCode = (error: unknown) =>
  ((error as HttpException).getResponse() as { code?: string }).code;

/**
 * Real Postgres (DATABASE_URL). Creates its own warehouses (codes outside the WH-nnnn
 * pattern so the next-code sequence is untouched) and removes everything it made.
 */
describe.sequential('InventoryService warehouse transfer (integration)', { timeout: 120_000 }, () => {
  const prisma = { db } as PrismaService;
  // Transfer / list / movements do not touch the bike or battery services.
  const inventory = new InventoryService(prisma, {} as never, {} as never, {} as never);
  const ref = `t${Date.now()}`;
  let seq = 0;
  const uniq = (label: string) => `${ref}-${label}-${++seq}`;

  const warehouseIds: number[] = [];
  const batteryIds: number[] = [];
  let adminId: number;
  let ctx: ReadScopeContext;

  beforeAll(async () => {
    await db.connect({ url: process.env['DATABASE_URL']! });
    const roleId = (await db.orm.public.Role.orderBy((r) => r.id.asc()).first())!.id;
    const admin = await db.orm.public.User.create({
      username: `${ref}-admin`,
      firstName: 'admin',
      lastName: 't',
      email: `${ref}-admin@example.com`,
      type: 'admin',
      roleId,
      isActive: true,
    });
    adminId = admin.id;
    ctx = {
      user: { sub: admin.id, username: admin.username, type: 'admin', roleId, stationId: null, adminBypass: true },
      isAdminBypass: true,
    };
  });

  afterAll(async () => {
    if (warehouseIds.length) {
      await db.orm.public.InventoryMovement.where((r) => r.warehouseId.in(warehouseIds)).deleteAll();
      await db.orm.public.InventoryItem.where((r) => r.warehouseId.in(warehouseIds)).deleteAll();
    }
    if (batteryIds.length) {
      await db.orm.public.Battery.where((r) => r.id.in(batteryIds)).deleteAll();
    }
    if (warehouseIds.length) {
      await db.orm.public.Warehouse.where((r) => r.id.in(warehouseIds)).deleteAll();
    }
    if (adminId) {
      await db.orm.public.User.where({ id: adminId }).delete();
    }
  });

  async function mkWarehouse(status: 'active' | 'inactive' = 'active') {
    const code = uniq('wh');
    const wh = await db.orm.public.Warehouse.create({ code, name: code, status });
    warehouseIds.push(wh.id);
    return wh;
  }

  async function stockBattery(warehouseId: number) {
    const battery = await db.orm.public.Battery.create({ serialNumber: uniq('bat'), status: BATTERY_STATUS_IN_STOCK });
    batteryIds.push(battery.id);
    return db.orm.public.InventoryItem.create({ kind: 'battery', warehouseId, batteryId: battery.id });
  }

  it('moves items and logs a transfer on both warehouses', async () => {
    const from = await mkWarehouse();
    const to = await mkWarehouse();
    const a = await stockBattery(from.id);
    const b = await stockBattery(from.id);
    const stays = await stockBattery(from.id);

    const moved = await inventory.transferItems(from.id, { itemIds: [a.id, b.id], toWarehouseId: to.id }, ctx);
    expect(moved.map((i) => i.id).sort()).toEqual([a.id, b.id].sort());

    const inFrom = await inventory.findAll(ctx, undefined, from.id);
    const inTo = await inventory.findAll(ctx, 'battery', to.id);
    expect(inFrom.map((i) => i.id)).toEqual([stays.id]);
    expect(inTo.map((i) => i.id).sort()).toEqual([a.id, b.id].sort());

    const outLog = await inventory.listWarehouseMovements(from.id, ctx);
    const inLog = await inventory.listWarehouseMovements(to.id, ctx);
    expect(outLog.filter((m) => m.kind === 'transfer')).toHaveLength(2);
    expect(inLog.filter((m) => m.kind === 'transfer')).toHaveLength(2);
    expect(outLog[0]!.details).toBe(`transfer_out:${to.code}`);
    expect(inLog[0]!.details).toBe(`transfer_in:${from.code}`);
    expect(inLog[0]!.batterySerial).toMatch(new RegExp(`^${ref}-bat-`));
    expect(inLog[0]!.actor?.id).toBe(adminId);
  });

  it('rejects a transfer to the same warehouse', async () => {
    const wh = await mkWarehouse();
    const item = await stockBattery(wh.id);
    await expect(
      inventory.transferItems(wh.id, { itemIds: [item.id], toWarehouseId: wh.id }, ctx),
    ).rejects.toSatisfy((e) => errorCode(e) === 'inventory.transferSameWarehouse');
  });

  it('rejects a transfer to an inactive warehouse and changes nothing', async () => {
    const from = await mkWarehouse();
    const to = await mkWarehouse('inactive');
    const item = await stockBattery(from.id);
    await expect(
      inventory.transferItems(from.id, { itemIds: [item.id], toWarehouseId: to.id }, ctx),
    ).rejects.toSatisfy((e) => errorCode(e) === 'inventory.warehouseInactive');
    expect((await db.orm.public.InventoryItem.first({ id: item.id }))!.warehouseId).toBe(from.id);
  });

  it('rejects the whole transfer when any item is in another warehouse', async () => {
    const from = await mkWarehouse();
    const other = await mkWarehouse();
    const to = await mkWarehouse();
    const mine = await stockBattery(from.id);
    const foreign = await stockBattery(other.id);
    await expect(
      inventory.transferItems(from.id, { itemIds: [mine.id, foreign.id], toWarehouseId: to.id }, ctx),
    ).rejects.toSatisfy((e) => errorCode(e) === 'inventory.transferItemNotInWarehouse');
    expect((await db.orm.public.InventoryItem.first({ id: mine.id }))!.warehouseId).toBe(from.id);
    expect(await inventory.listWarehouseMovements(from.id, ctx)).toHaveLength(0);
  });
});
