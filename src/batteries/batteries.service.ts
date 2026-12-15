import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { apiBadRequest } from '../errors/api-error.js';
import { BatteriesCodes } from '../errors/codes.js';
import { bikeIdsSeenAtStation } from '../auth/swapper-station-assets.js';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { batteryReadFilter, isUnrestrictedRead } from '../auth/read-scope.js';
import { isUniqueViolation, withoutUndefined } from '../prisma/errors.js';
import type { Battery } from '../prisma/types.js';
import { PrismaService } from '../prisma.service.js';
import { buildBatteryReadQuery, buildBatterySerialReadQuery } from './battery-read.query.js';
import { toBatteryReadView, type BatteryReadView } from './battery-read-view.js';
import { isOpenSwapStatus } from '../swaps/swap-state-machine.js';
import { BATTERY_STATUS_IN_STOCK, batteryStatusAtStation, isBatteryNonAssignable } from './battery-status.js';
import {
  batteryBelongsInInventory,
  ensureInventoryItem,
  syncBatteryInventory,
  syncBikeInventory,
} from '../inventory/inventory-lifecycle.js';
import { CreateBatteryDto } from './create-battery.dto.js';
import { UpdateBatteryDto } from './update-battery.dto.js';
import { listPage, mapPage, type Page, type PageRequest } from '../pagination/pagination.js';

type Tx = Parameters<Parameters<PrismaService['db']['transaction']>[0]>[0];

function effectiveBatteryStatus(
  pack: { status: string } | null | undefined,
  scalarPatch: ReturnType<typeof withoutUndefined>,
): string | undefined {
  const patched = scalarPatch.status as string | undefined;
  return patched ?? pack?.status;
}

@Injectable()
export class BatteriesService {
  constructor(private readonly prisma: PrismaService) {}

  private batteryReadQuery(client: typeof this.prisma.db | Tx = this.prisma.db) {
    return buildBatteryReadQuery(client);
  }

  private async presentBatteryRead(
    id: number,
    client: typeof this.prisma.db | Tx = this.prisma.db,
  ): Promise<BatteryReadView> {
    const row = await this.batteryReadQuery(client).first({ id });
    if (!row) {
      throw new NotFoundException(`Battery with id ${id} not found`);
    }
    return toBatteryReadView(row);
  }

  /**
   * Swapper may read packs at their station, packs **in_use** (any station), or packs on a bike
   * they may read (aligned with bike list scope).
   */
  private notFoundForBattery(battery: Battery): NotFoundException {
    return new NotFoundException(
      `No battery found with serial number "${battery.serialNumber}"`,
    );
  }

  private async assertCanReadBattery(battery: Battery, ctx: ReadScopeContext): Promise<void> {
    if (isUnrestrictedRead(ctx)) {
      return;
    }
    if (ctx.user.type !== 'swapper') {
      throw new ForbiddenException('Insufficient scope to read batteries');
    }
    if (ctx.user.stationId == null) {
      throw new ForbiddenException('Swapper is not assigned to a station');
    }
    if (battery.status === 'in_use') {
      return;
    }
    if (battery.stationId === ctx.user.stationId) {
      return;
    }
    const bike =
      (await this.prisma.db.orm.public.Bike.where({ currentBatteryId: battery.id })
        .include('user')
        .first()) ?? null;
    if (!bike) {
      // Serial exists but pack is not at this station and not mounted on a bike (or visibility rules hide it).
      throw this.notFoundForBattery(battery);
    }
    if (bike.userId === ctx.user.sub) {
      return;
    }
    const seenIds = await bikeIdsSeenAtStation(this.prisma, ctx.user.stationId);
    if (seenIds.includes(bike.id)) {
      return;
    }
    throw this.notFoundForBattery(battery);
  }

  async findAll(ctx: ReadScopeContext, page: PageRequest | null = null): Promise<Page<BatteryReadView>> {
    const filter = batteryReadFilter(ctx);
    const query = this.batteryReadQuery();

    const rows = filter.unrestricted
      ? await listPage(query, page)
      : await listPage(query.where({ stationId: filter.stationId }), page);

    return mapPage(rows, (row) => toBatteryReadView(row));
  }

  async findOne(id: number, ctx: ReadScopeContext): Promise<BatteryReadView> {
    const battery = await this.batteryReadQuery().first({ id });

    if (!battery) {
      throw new NotFoundException(`Battery with id ${id} not found`);
    }

    try {
      await this.assertCanReadBattery(battery, ctx);
    } catch (err) {
      if (err instanceof NotFoundException) {
        throw new NotFoundException(`Battery with id ${id} not found`);
      }
      throw err;
    }

    return toBatteryReadView(battery);
  }

  async findOneBySerial(serialNumber: string, ctx: ReadScopeContext): Promise<BatteryReadView> {
    const normalized = serialNumber.trim();
    if (normalized === '') {
      apiBadRequest(BatteriesCodes.serialQueryRequired);
    }

    // Confirm caller may use battery reads (swapper station / role gate)
    batteryReadFilter(ctx);

    const battery = await buildBatterySerialReadQuery(this.prisma.db).first({ serialNumber: normalized });

    if (!battery) {
      throw new NotFoundException('No battery found with this serial number');
    }

    await this.assertCanReadBattery(battery, ctx);

    return toBatteryReadView(battery);
  }

  async create(data: CreateBatteryDto): Promise<BatteryReadView> {
    if (data.stationId != null) {
      apiBadRequest(BatteriesCodes.stationRequiresInventory);
    }

    if (data.status === 'charging') {
      apiBadRequest(BatteriesCodes.chargingRequiresStation);
    }
    if (data.status === 'in_use') {
      apiBadRequest(BatteriesCodes.inUseRequiresBike);
    }

    const soc = data.soc ?? 100;
    const defaultStatus = 'available' as const;

    try {
      return await this.prisma.db.transaction(async (tx) => {
        const battery = await tx.orm.public.Battery.create({
          serialNumber: data.serialNumber,
          manufacturer: data.manufacturer,
          oem: data.oem,
          model: data.model,
          capacity: data.capacity,
          batteryType: data.batteryType ?? 'lithium',
          status: data.status ?? defaultStatus,
          soc,
          soh: data.soh ?? 100,
          cycleCount: data.cycleCount ?? 0,
          voltage: data.voltage,
          stationId: data.stationId,
        });

        await syncBatteryInventory(tx, battery);
        await this.assertBatteryStatusPlacement(tx, battery);
        return this.presentBatteryRead(battery.id, tx);
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        apiBadRequest(BatteriesCodes.duplicateSerial);
      }

      throw error;
    }
  }

  async update(id: number, data: UpdateBatteryDto, ctx: ReadScopeContext): Promise<BatteryReadView> {
    const existing = await this.findOne(id, ctx);

    const bikePresent = data.bikeId !== undefined;
    const stationPresent = data.stationId !== undefined;
    const wantsBikeAttach = bikePresent && data.bikeId !== null;
    const wantsBikeDetach = bikePresent && data.bikeId === null;
    const wantsStation = stationPresent && data.stationId !== null;

    if (wantsBikeAttach && wantsStation) {
      apiBadRequest(BatteriesCodes.bikeAndStation);
    }

    const stationIdAfterPatch =
      data.stationId !== undefined ? data.stationId : existing.stationId;

    const scalarPatch = withoutUndefined({
      serialNumber: data.serialNumber,
      manufacturer: data.manufacturer,
      oem: data.oem,
      model: data.model,
      capacity: data.capacity,
      batteryType: data.batteryType,
      status:
        data.status ??
        (data.soc !== undefined &&
        stationIdAfterPatch != null &&
        existing.status !== 'in_use' &&
        !isBatteryNonAssignable(existing.status)
          ? batteryStatusAtStation(data.soc)
          : undefined),
      soc: data.soc,
      soh: data.soh,
      cycleCount: data.cycleCount,
      voltage: data.voltage,
    });

    const nextStatus =
      (scalarPatch.status as string | undefined) ?? existing.status;

    if (nextStatus === 'charging' && stationIdAfterPatch == null && !(wantsStation && data.stationId != null)) {
      apiBadRequest(BatteriesCodes.chargingRequiresStation);
    }

    if (nextStatus === 'in_use' && !wantsBikeAttach) {
      if (!(await this.isMountedOrReserved(this.prisma.db, id))) {
        apiBadRequest(BatteriesCodes.inUseRequiresBike);
      }
    }

    try {
      if (wantsBikeAttach) {
        return await this.prisma.db.transaction(async (tx) =>
          this.applyAttachToBike(tx, id, data.bikeId as number, scalarPatch),
        );
      }

      if (wantsBikeDetach) {
        return await this.prisma.db.transaction(async (tx) =>
          this.applyDetachFromBike(tx, id, scalarPatch),
        );
      }

      if (stationPresent) {
        return await this.prisma.db.transaction(async (tx) =>
          this.applyAttachToStation(tx, id, data.stationId ?? null, scalarPatch),
        );
      }

      const battery = await this.prisma.db.transaction(async (tx) => {
        const updated = await tx.orm.public.Battery.where({ id }).update(scalarPatch);

        if (!updated) {
          throw new NotFoundException(`Battery with id ${id} not found`);
        }

        await syncBatteryInventory(tx, updated);
        await this.assertBatteryStatusPlacement(tx, updated);
        return this.presentBatteryRead(id, tx);
      });

      return battery;
    } catch (error) {
      if (isUniqueViolation(error)) {
        apiBadRequest(BatteriesCodes.duplicateSerial);
      }

      throw error;
    }
  }

  private async assertBatteryStatusPlacement(
    tx: Tx,
    battery: { id: number; status: string; stationId: number | null },
  ): Promise<void> {
    if (battery.status === 'charging' && battery.stationId == null) {
      apiBadRequest(BatteriesCodes.chargingRequiresStation);
    }
    if (battery.status === 'in_use' && !(await this.isMountedOrReserved(tx, battery.id))) {
      apiBadRequest(BatteriesCodes.inUseRequiresBike);
    }
  }

  /** `in_use` packs are mounted on a bike, or reserved at a station for an open swap. */
  private async isMountedOrReserved(client: typeof this.prisma.db | Tx, batteryId: number): Promise<boolean> {
    const mounted = await client.orm.public.Bike.where({ currentBatteryId: batteryId }).first();
    if (mounted) {
      return true;
    }
    const swaps = await client.orm.public.SwapTransaction.where({ newBatteryId: batteryId }).all();
    return swaps.some((swap) => isOpenSwapStatus(swap.status));
  }

  /** Mount a pack on a bike inside the caller's transaction (warehouse issue of bike + pack). */
  attachToBikeInTx(tx: Tx, batteryId: number, bikeId: number): Promise<BatteryReadView> {
    return this.applyAttachToBike(tx, batteryId, bikeId, {});
  }

  private assertBatteryAssignableStatus(status: string | undefined): void {
    if (isBatteryNonAssignable(status)) {
      apiBadRequest(BatteriesCodes.notAssignable);
    }
  }

  private async clearBatteryFromBikes(tx: Tx, batteryId: number): Promise<void> {
    const bikes = await tx.orm.public.Bike.where({
      currentBatteryId: batteryId,
    }).all();

    for (const bike of bikes) {
      await tx.orm.public.Bike.where({ id: bike.id }).update({
        currentBatteryId: null,
      });
    }
  }

  private async applyAttachToStation(
    tx: Tx,
    batteryId: number,
    stationId: number | null,
    scalarPatch: ReturnType<typeof withoutUndefined>,
  ): Promise<BatteryReadView> {
    if (stationId != null) {
      const pack = await tx.orm.public.Battery.first({ id: batteryId });
      this.assertBatteryAssignableStatus(effectiveBatteryStatus(pack, scalarPatch));

      const mounted = await tx.orm.public.Bike.where({ currentBatteryId: batteryId }).first();
      if (mounted) {
        apiBadRequest(BatteriesCodes.bikeViaSwapOnly);
      }

      if (
        pack == null ||
        !(await batteryBelongsInInventory(tx, { id: batteryId }))
      ) {
        apiBadRequest(BatteriesCodes.stationRequiresInventory);
      }
    } else {
      await this.clearBatteryFromBikes(tx, batteryId);
    }

    const existing = await tx.orm.public.Battery.first({ id: batteryId });
    const soc =
      (scalarPatch.soc as number | undefined) ?? existing?.soc ?? 100;
    const explicitStatus = scalarPatch.status as string | undefined;
    const statusPatch =
      stationId != null && explicitStatus === undefined
        ? { status: batteryStatusAtStation(soc) }
        : {};

    const battery = await tx.orm.public.Battery.where({ id: batteryId }).update({
      ...scalarPatch,
      ...statusPatch,
      stationId,
    });

    if (!battery) {
      throw new NotFoundException(`Battery with id ${batteryId} not found`);
    }

    await syncBatteryInventory(tx, battery);
    await this.assertBatteryStatusPlacement(tx, battery);
    return this.presentBatteryRead(batteryId, tx);
  }

  private async applyDetachFromBike(
    tx: Tx,
    batteryId: number,
    scalarPatch: ReturnType<typeof withoutUndefined>,
  ): Promise<BatteryReadView> {
    const holdingBike = await tx.orm.public.Bike.where({
      currentBatteryId: batteryId,
    }).first();

    if (holdingBike) {
      await tx.orm.public.Bike.where({ id: holdingBike.id }).update({
        currentBatteryId: null,
      });
    }

    const battery = await tx.orm.public.Battery.where({ id: batteryId }).update(scalarPatch);

    if (!battery) {
      throw new NotFoundException(`Battery with id ${batteryId} not found`);
    }

    await syncBatteryInventory(tx, battery);
    await this.assertBatteryStatusPlacement(tx, battery);
    return this.presentBatteryRead(batteryId, tx);
  }

  private async applyAttachToBike(
    tx: Tx,
    batteryId: number,
    bikeId: number,
    scalarPatch: ReturnType<typeof withoutUndefined>,
  ): Promise<BatteryReadView> {
    const pack = await tx.orm.public.Battery.first({ id: batteryId });
    if (!pack) {
      throw new NotFoundException(`Battery with id ${batteryId} not found`);
    }

    this.assertBatteryAssignableStatus(effectiveBatteryStatus(pack, scalarPatch));

    const bike = await tx.orm.public.Bike.first({ id: bikeId });
    if (!bike) {
      throw new NotFoundException(`Bike with id ${bikeId} not found`);
    }

    if (bike.ownerId == null) {
      apiBadRequest(BatteriesCodes.warehouseBikeInstall);
    }

    if (bike.currentBatteryId != null && bike.currentBatteryId !== batteryId) {
      apiBadRequest(BatteriesCodes.bikeHasDifferentBattery);
    }

    const completedSwap = await tx.orm.public.SwapTransaction.where({
      bikeId,
      status: 'completed',
    }).first();
    if (completedSwap) {
      apiBadRequest(BatteriesCodes.bikeViaSwapOnly);
    }

    if (pack.stationId != null) {
      apiBadRequest(BatteriesCodes.bikeViaSwapOnly);
    }

    const mountedElsewhere = await tx.orm.public.Bike.where({
      currentBatteryId: batteryId,
    }).first();
    if (mountedElsewhere && mountedElsewhere.id !== bikeId) {
      apiBadRequest(BatteriesCodes.bikeHasDifferentBattery);
    }

    const alreadyOnBike = mountedElsewhere?.id === bikeId;
    if (!alreadyOnBike) {
      if (!(await batteryBelongsInInventory(tx, { id: batteryId }))) {
        apiBadRequest(BatteriesCodes.bikeViaSwapOnly);
      }
    }

    await this.clearBatteryFromBikes(tx, batteryId);
    await tx.orm.public.Bike.where({ id: bikeId }).update({ currentBatteryId: batteryId });

    const battery = await tx.orm.public.Battery.where({ id: batteryId }).update({
      ...scalarPatch,
      stationId: null,
      status: 'in_use',
    });

    if (!battery) {
      throw new NotFoundException(`Battery with id ${batteryId} not found`);
    }

    await syncBatteryInventory(tx, battery);
    await this.assertBatteryStatusPlacement(tx, battery);
    return this.presentBatteryRead(batteryId, tx);
  }

  /** Clear station/bike placement and sync warehouse inventory (out-of-service packs keep their status). */
  async returnToInventory(id: number, ctx: ReadScopeContext): Promise<BatteryReadView> {
    await this.findOne(id, ctx);

    return this.prisma.db.transaction(async (tx) => {
      const existing = await tx.orm.public.Battery.first({ id });
      if (!existing) {
        throw new NotFoundException(`Battery with id ${id} not found`);
      }

      await this.clearBatteryFromBikes(tx, id);

      const statusAfter = isBatteryNonAssignable(existing.status)
        ? existing.status
        : BATTERY_STATUS_IN_STOCK;

      const battery = await tx.orm.public.Battery.where({ id }).update({
        stationId: null,
        status: statusAfter,
      });

      if (!battery) {
        throw new NotFoundException(`Battery with id ${id} not found`);
      }

      await syncBatteryInventory(tx, battery, ctx.user.sub);
      await this.assertBatteryStatusPlacement(tx, battery);
      const inStock = await batteryBelongsInInventory(tx, { id: battery.id });
      if (inStock) {
        await ensureInventoryItem(tx, 'battery', id, {
          actorUserId: ctx.user.sub,
          details: 'return_to_warehouse',
        });
      }
      return this.presentBatteryRead(id, tx);
    });
  }

  async remove(id: number, ctx: ReadScopeContext): Promise<BatteryReadView> {
    const existing = await this.findOne(id, ctx);

    const battery = await this.prisma.db.orm.public.Battery.where({ id }).delete();

    if (!battery) {
      throw new NotFoundException(`Battery with id ${id} not found`);
    }

    return existing;
  }
}
