import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { apiBadRequest } from '../errors/api-error.js';
import { BATTERY_STATUS_IN_STOCK } from '../batteries/battery-status.js';
import { bikeStatusForAssignment } from '../bikes/bike-status.js';
import { assertActiveWarehouse } from '../warehouses/default-warehouse.js';
import { BatteriesCodes, BikesCodes, InventoryCodes } from '../errors/codes.js';
import { assertRiderBelongsToOwner } from '../fleet/fleet-rules.js';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { isUnrestrictedRead } from '../auth/read-scope.js';
import { BatteriesService } from '../batteries/batteries.service.js';
import type { BatteryReadView } from '../batteries/battery-read-view.js';
import { BikesService } from '../bikes/bikes.service.js';
import type { BikeReadView } from '../bikes/bike-read-view.js';
import { isUniqueViolation, withoutUndefined } from '../prisma/errors.js';
import type {
  Battery,
  Bike,
  InventoryItemKind,
  InventoryMovement,
} from '../prisma/types.js';
import { PrismaService } from '../prisma.service.js';
import {
  assertBikeMayReturnToWarehouse,
  batteryBelongsInInventory,
  ensureInventoryItem,
  syncBikeInventory,
} from './inventory-lifecycle.js';
import { assertUserActiveForAssignment } from '../users/assert-user-active.js';
import { IssueInventoryBatteryBikeDto } from './issue-inventory-battery-bike.dto.js';
import { IssueInventoryBatteryStationDto } from './issue-inventory-battery-station.dto.js';
import { IssueInventoryBikeDto } from './issue-inventory-bike.dto.js';
import { ReceiveInventoryBatteryDto } from './receive-inventory-battery.dto.js';
import { ReceiveInventoryBikeDto } from './receive-inventory-bike.dto.js';
import { TransferInventoryDto } from './transfer-inventory.dto.js';
import { UpdateInventoryItemDto } from './update-inventory-item.dto.js';

export const WAREHOUSE_MOVEMENTS_DEFAULT_LIMIT = 200;
const WAREHOUSE_MOVEMENTS_MAX_LIMIT = 1000;

export type WarehouseMovementView = InventoryMovement & {
  actor: { id: number; username: string; firstName: string | null; lastName: string | null } | null;
  bikePlate: string | null;
  batterySerial: string | null;
};

export type InventoryItemDetail = {
  id: number;
  kind: InventoryItemKind;
  bikeId: number | null;
  batteryId: number | null;
  receivedAt: Date;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  bike: Bike | null;
  battery: Battery | null;
  movements: InventoryMovement[];
};

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bikesService: BikesService,
    private readonly batteriesService: BatteriesService,
  ) {}

  private assertInventoryRead(ctx: ReadScopeContext): void {
    if (!isUnrestrictedRead(ctx)) {
      throw new ForbiddenException('Insufficient scope to read inventory');
    }
  }

  private itemQuery() {
    return this.prisma.db.orm.public.InventoryItem.include('bike')
      .include('battery')
      .include('warehouse')
      .include('movements');
  }

  async findAll(
    ctx: ReadScopeContext,
    kind?: InventoryItemKind,
    warehouseId?: number,
  ): Promise<InventoryItemDetail[]> {
    this.assertInventoryRead(ctx);
    return this.itemQuery()
      .where(withoutUndefined({ kind, warehouseId }))
      .orderBy((row) => row.receivedAt.desc())
      .all();
  }

  /**
   * Movement log for one warehouse, newest first. Bike plate / battery serial are
   * resolved separately because issued items no longer have an inventory row.
   */
  async listWarehouseMovements(
    warehouseId: number,
    ctx: ReadScopeContext,
    limit = WAREHOUSE_MOVEMENTS_DEFAULT_LIMIT,
  ): Promise<WarehouseMovementView[]> {
    this.assertInventoryRead(ctx);
    const warehouse = await this.prisma.db.orm.public.Warehouse.first({ id: warehouseId });
    if (!warehouse) {
      throw new NotFoundException(`Warehouse with id ${warehouseId} not found`);
    }

    const movements = await this.prisma.db.orm.public.InventoryMovement.include('actor', (actor) =>
      actor.select('id', 'username', 'firstName', 'lastName'),
    )
      .where({ warehouseId })
      .orderBy([(row) => row.createdAt.desc(), (row) => row.id.desc()])
      .limit(Math.min(Math.max(limit, 1), WAREHOUSE_MOVEMENTS_MAX_LIMIT))
      .all();

    const bikeIds = [...new Set(movements.flatMap((m) => (m.bikeId != null ? [m.bikeId] : [])))];
    const batteryIds = [
      ...new Set(movements.flatMap((m) => (m.batteryId != null ? [m.batteryId] : []))),
    ];
    const [bikes, batteries] = await Promise.all([
      bikeIds.length
        ? this.prisma.db.orm.public.Bike.select('id', 'plateNumber')
            .where((row) => row.id.in(bikeIds))
            .all()
        : Promise.resolve([]),
      batteryIds.length
        ? this.prisma.db.orm.public.Battery.select('id', 'serialNumber')
            .where((row) => row.id.in(batteryIds))
            .all()
        : Promise.resolve([]),
    ]);
    const plateById = new Map(bikes.map((b) => [b.id, b.plateNumber]));
    const serialById = new Map(batteries.map((b) => [b.id, b.serialNumber]));

    return movements.map((m) => ({
      ...m,
      bikePlate: m.bikeId != null ? (plateById.get(m.bikeId) ?? null) : null,
      batterySerial: m.batteryId != null ? (serialById.get(m.batteryId) ?? null) : null,
    }));
  }

  /**
   * Moves in-stock items from one warehouse to another active warehouse. Writes a
   * `transfer` movement on each side so both warehouse histories show it.
   */
  async transferItems(
    fromWarehouseId: number,
    data: TransferInventoryDto,
    ctx: ReadScopeContext,
  ): Promise<InventoryItemDetail[]> {
    this.assertInventoryRead(ctx);
    if (fromWarehouseId === data.toWarehouseId) {
      apiBadRequest(InventoryCodes.transferSameWarehouse);
    }
    const itemIds = [...new Set(data.itemIds)];

    await this.prisma.db.transaction(async (tx) => {
      const from = await tx.orm.public.Warehouse.first({ id: fromWarehouseId });
      if (!from) {
        throw new NotFoundException(`Warehouse with id ${fromWarehouseId} not found`);
      }
      await assertActiveWarehouse(tx, data.toWarehouseId);
      const to = await tx.orm.public.Warehouse.first({ id: data.toWarehouseId });
      if (!to) {
        apiBadRequest(InventoryCodes.warehouseNotFound, {
          params: { warehouseId: data.toWarehouseId },
        });
      }

      const items = await tx.orm.public.InventoryItem.where((row) => row.id.in(itemIds)).all();
      const misplaced = itemIds.filter(
        (id) => !items.some((item) => item.id === id && item.warehouseId === fromWarehouseId),
      );
      if (misplaced.length > 0) {
        apiBadRequest(InventoryCodes.transferItemNotInWarehouse, {
          params: { itemIds: misplaced.join(', ') },
        });
      }

      await tx.orm.public.InventoryItem.where((row) => row.id.in(itemIds)).updateAll({
        warehouseId: data.toWarehouseId,
      });

      const note = data.notes?.trim() ? ` ${data.notes.trim()}` : '';
      for (const item of items) {
        const base = {
          inventoryItemId: item.id,
          kind: 'transfer' as const,
          bikeId: item.bikeId,
          batteryId: item.batteryId,
          actorUserId: ctx.user.sub,
        };
        await tx.orm.public.InventoryMovement.create({
          ...base,
          warehouseId: fromWarehouseId,
          details: `transfer_out:${to.code}${note}`,
        });
        await tx.orm.public.InventoryMovement.create({
          ...base,
          warehouseId: data.toWarehouseId,
          details: `transfer_in:${from.code}${note}`,
        });
      }
    });

    return this.itemQuery()
      .where((row) => row.id.in(itemIds))
      .all();
  }

  async findOne(id: number, ctx: ReadScopeContext): Promise<InventoryItemDetail> {
    this.assertInventoryRead(ctx);
    const item = await this.itemQuery().first({ id });
    if (!item) {
      throw new NotFoundException(`Inventory item with id ${id} not found`);
    }
    return item;
  }

  async listMovements(id: number, ctx: ReadScopeContext) {
    await this.findOne(id, ctx);
    return this.prisma.db.orm.public.InventoryMovement.where({ inventoryItemId: id })
      .orderBy((row) => row.createdAt.desc())
      .all();
  }

  async receiveBike(
    data: ReceiveInventoryBikeDto,
    actorUserId: number,
  ): Promise<InventoryItemDetail> {
    try {
      return await this.prisma.db.transaction(async (tx) => {
        await assertActiveWarehouse(tx, data.warehouseId);

        const bike = await tx.orm.public.Bike.create({
          plateNumber: data.plateNumber,
          chassisNumber: data.chassisNumber,
          serialNumber: data.serialNumber,
          model: data.model,
          image: data.image,
          status: bikeStatusForAssignment({ ownerId: null, userId: null }),
          ownerId: null,
          userId: null,
          currentBatteryId: null,
        });

        await ensureInventoryItem(tx, 'bike', bike.id, {
          actorUserId,
          details: 'receive_bike',
          warehouseId: data.warehouseId,
        });

        if (data.notes) {
          await tx.orm.public.InventoryItem.where({ bikeId: bike.id }).update({
            notes: data.notes,
          });
        }

        const item = await tx.orm.public.InventoryItem.include('bike')
          .include('battery')
          .include('movements')
          .first({ bikeId: bike.id });

        if (!item) {
          throw new NotFoundException('Inventory record missing after receive');
        }

        return item;
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        apiBadRequest(InventoryCodes.duplicateBike);
      }
      throw error;
    }
  }

  async receiveBattery(
    data: ReceiveInventoryBatteryDto,
    actorUserId: number,
  ): Promise<InventoryItemDetail> {
    const soc = data.soc ?? 100;

    try {
      return await this.prisma.db.transaction(async (tx) => {
        await assertActiveWarehouse(tx, data.warehouseId);

        const battery = await tx.orm.public.Battery.create({
          serialNumber: data.serialNumber,
          manufacturer: data.manufacturer,
          oem: data.oem,
          model: data.model,
          capacity: data.capacity,
          batteryType: data.batteryType ?? 'lithium',
          status: BATTERY_STATUS_IN_STOCK,
          soc,
          soh: data.soh ?? 100,
          cycleCount: data.cycleCount ?? 0,
          voltage: data.voltage,
          stationId: null,
        });

        await ensureInventoryItem(tx, 'battery', battery.id, {
          actorUserId,
          details: 'receive_battery',
          warehouseId: data.warehouseId,
        });

        if (data.notes) {
          await tx.orm.public.InventoryItem.where({ batteryId: battery.id }).update({
            notes: data.notes,
          });
        }

        const item = await tx.orm.public.InventoryItem.include('bike')
          .include('battery')
          .include('movements')
          .first({ batteryId: battery.id });

        if (!item) {
          throw new NotFoundException('Inventory record missing after receive');
        }

        return item;
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        apiBadRequest(InventoryCodes.duplicateBattery);
      }
      throw error;
    }
  }

  async issueBike(id: number, data: IssueInventoryBikeDto, ctx: ReadScopeContext): Promise<BikeReadView> {
    const item = await this.findOne(id, ctx);
    if (item.kind !== 'bike' || item.bikeId == null) {
      apiBadRequest(InventoryCodes.notBike);
    }

    const owner = await this.prisma.db.orm.public.Owner.first({ id: data.ownerId });
    if (!owner) {
      apiBadRequest(InventoryCodes.ownerNotFound, { params: { ownerId: data.ownerId } });
    }

    if (data.userId != null) {
      await assertRiderBelongsToOwner(this.prisma, data.userId, data.ownerId);
      // A rider needs a pack on the bike, and a warehouse bike cannot hold one: the pack is issued with it.
      if (data.batteryId == null) {
        apiBadRequest(BikesCodes.riderRequiresBattery);
      }
      await assertUserActiveForAssignment(this.prisma, data.userId);
    }

    if (data.batteryId == null) {
      return this.bikesService.update(item.bikeId, { ownerId: data.ownerId }, ctx);
    }

    const batteryItem = await this.itemQuery().first({ batteryId: data.batteryId });
    if (!batteryItem) {
      apiBadRequest(InventoryCodes.batteryNotInStock);
    }
    await this.findOne(batteryItem.id, ctx);

    const bikeId = item.bikeId;
    const batteryId = data.batteryId;
    const { ownerId, userId } = data;
    const actorUserId = ctx.user.sub;

    // Owner, pack and rider land together, or not at all.
    await this.prisma.db.transaction(async (tx) => {
      const owned = await tx.orm.public.Bike.where({ id: bikeId }).update({
        ownerId,
        status: bikeStatusForAssignment({ ownerId, userId: null }),
      });
      if (!owned) {
        throw new NotFoundException(`Bike with id ${bikeId} not found`);
      }
      await syncBikeInventory(tx, owned, actorUserId);

      await this.batteriesService.attachToBikeInTx(tx, batteryId, bikeId);

      if (userId != null) {
        await this.bikesService.releaseRiderFromOtherBike(tx, userId, bikeId);
        const ridden = await tx.orm.public.Bike.where({ id: bikeId }).update({
          userId,
          status: bikeStatusForAssignment({ ownerId, userId }),
        });
        if (ridden) {
          await syncBikeInventory(tx, ridden, actorUserId);
        }
      }
    });

    return this.bikesService.findOne(bikeId, ctx);
  }

  async issueBatteryToStation(
    id: number,
    data: IssueInventoryBatteryStationDto,
    ctx: ReadScopeContext,
  ): Promise<BatteryReadView> {
    const item = await this.findOne(id, ctx);
    if (item.kind !== 'battery' || item.batteryId == null) {
      apiBadRequest(InventoryCodes.notBattery);
    }

    const station = await this.prisma.db.orm.public.Station.first({ id: data.stationId });
    if (!station) {
      apiBadRequest(InventoryCodes.stationNotFound, { params: { stationId: data.stationId } });
    }

    return this.batteriesService.update(item.batteryId, { stationId: data.stationId }, ctx);
  }

  async issueBatteryToBike(
    id: number,
    data: IssueInventoryBatteryBikeDto,
    ctx: ReadScopeContext,
  ): Promise<BatteryReadView> {
    const item = await this.findOne(id, ctx);
    if (item.kind !== 'battery' || item.batteryId == null) {
      apiBadRequest(InventoryCodes.notBattery);
    }

    const bike = await this.prisma.db.orm.public.Bike.first({ id: data.bikeId });
    if (!bike) {
      throw new NotFoundException(`Bike with id ${data.bikeId} not found`);
    }

    return this.batteriesService.update(item.batteryId, { bikeId: data.bikeId }, ctx);
  }

  async returnBikeToStock(bikeId: number, ctx: ReadScopeContext): Promise<InventoryItemDetail> {
    const bike = await this.prisma.db.orm.public.Bike.where({ id: bikeId }).first();
    if (!bike) {
      throw new NotFoundException(`Bike with id ${bikeId} not found`);
    }

    await this.prisma.db.transaction(async (tx) => {
      await assertBikeMayReturnToWarehouse(tx, bike);
    });

    await this.bikesService.update(
      bikeId,
      { ownerId: null, userId: null, currentBatteryId: null },
      ctx,
    );
    const item = await this.itemQuery().first({ bikeId });
    if (!item) {
      throw new NotFoundException(`No inventory record for bike ${bikeId} after return`);
    }
    return item;
  }

  async returnBatteryToStock(batteryId: number, ctx: ReadScopeContext): Promise<InventoryItemDetail> {
    await this.batteriesService.returnToInventory(batteryId, ctx);
    let item = await this.itemQuery().first({ batteryId });
    if (!item) {
      await this.prisma.db.transaction(async (tx) => {
        if (await batteryBelongsInInventory(tx, { id: batteryId })) {
          await ensureInventoryItem(tx, 'battery', batteryId, {
            actorUserId: ctx.user.sub,
            details: 'return_to_warehouse',
          });
        }
      });
      item = await this.itemQuery().first({ batteryId });
    }
    if (!item) {
      throw new NotFoundException(`No inventory record for battery ${batteryId} after return`);
    }
    return item;
  }

  async update(id: number, data: UpdateInventoryItemDto, ctx: ReadScopeContext): Promise<InventoryItemDetail> {
    await this.findOne(id, ctx);

    const item = await this.prisma.db.transaction(async (tx) => {
      const updated = await tx.orm.public.InventoryItem.include('bike')
        .include('battery')
        .include('movements')
        .where({ id })
        .update(withoutUndefined({ notes: data.notes }));

      if (!updated) {
        throw new NotFoundException(`Inventory item with id ${id} not found`);
      }

      if (data.notes !== undefined) {
        await tx.orm.public.InventoryMovement.create({
          inventoryItemId: id,
          warehouseId: updated.warehouseId,
          kind: 'adjust',
          bikeId: updated.bikeId,
          batteryId: updated.batteryId,
          actorUserId: ctx.user.sub,
          details: 'notes_updated',
        });
      }

      return updated;
    });

    return item;
  }

  async remove(id: number, ctx: ReadScopeContext): Promise<InventoryItemDetail> {
    const item = await this.findOne(id, ctx);

    await this.prisma.db.transaction(async (tx) => {
      await tx.orm.public.InventoryMovement.where({ inventoryItemId: id }).delete();
      await tx.orm.public.InventoryItem.where({ id }).delete();

      if (item.kind === 'bike' && item.bikeId != null) {
        await tx.orm.public.Bike.where({ id: item.bikeId }).delete();
      } else if (item.kind === 'battery' && item.batteryId != null) {
        await tx.orm.public.Battery.where({ id: item.batteryId }).delete();
      }
    });

    return item;
  }
}