import { Injectable, NotFoundException } from '@nestjs/common';
import { apiBadRequest } from '../errors/api-error.js';
import { BikesCodes } from '../errors/codes.js';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { bikeReadScope, denyOrNotFoundForScopedRead } from '../auth/read-scope.js';
import { assertRiderBelongsToOwner } from '../fleet/fleet-rules.js';
import { resolveFleetOwnerId } from '../fleet/resolve-fleet.js';
import { bikeIdsSeenAtStation } from '../auth/swapper-station-assets.js';
import { isUniqueViolation, withoutUndefined } from '../prisma/errors.js';
import type { Bike } from '../prisma/types.js';
import { PrismaService } from '../prisma.service.js';
import { buildBikeReadQuery } from './bike-read.query.js';
import { toBikeReadView, type BikeReadView } from './bike-read-view.js';
import {
  assertBikeMayReturnToWarehouse,
  bikeBelongsInInventory,
  syncBikeInventory,
} from '../inventory/inventory-lifecycle.js';
import { assertUserActiveForAssignment } from '../users/assert-user-active.js';
import { CreateBikeDto } from './create-bike.dto.js';
import { UploadsService } from '../uploads/uploads.service.js';
import { bikeStatusForAssignment } from './bike-status.js';
import { UpdateBikeDto } from './update-bike.dto.js';
import { listPage, mapPage, pageRows, type Page, type PageRequest } from '../pagination/pagination.js';

type Tx = Parameters<Parameters<PrismaService['db']['transaction']>[0]>[0];

@Injectable()
export class BikesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadsService: UploadsService,
  ) {}

  private bikeReadQuery(client: typeof this.prisma.db | Tx = this.prisma.db) {
    return buildBikeReadQuery(client);
  }

  private async presentBikeRead(
    id: number,
    client: typeof this.prisma.db | Tx = this.prisma.db,
  ): Promise<BikeReadView> {
    const row = await this.bikeReadQuery(client).first({ id });
    if (!row) {
      throw new NotFoundException(`Bike with id ${id} not found`);
    }
    return toBikeReadView(row);
  }

  async findAll(ctx: ReadScopeContext, page: PageRequest | null = null): Promise<Page<BikeReadView>> {
    const scope = bikeReadScope(ctx);
    const query = this.bikeReadQuery();

    if (scope.mode === 'unrestricted') {
      return mapPage(await listPage(query, page), (bike) => toBikeReadView(bike));
    }

    if (scope.mode === 'fleet') {
      const ownerId = await resolveFleetOwnerId(
        this.prisma,
        scope.actorUserId,
        scope.actorType,
      );
      return mapPage(await listPage(query.where({ ownerId }), page), (bike) => toBikeReadView(bike));
    }

    if (scope.mode === 'agent') {
      return mapPage(await listPage(query.where({ userId: scope.userId }), page), (bike) => toBikeReadView(bike));
    }

    const own = await this.bikeReadQuery().where({ userId: scope.userId }).all();
    const seenIds = await bikeIdsSeenAtStation(this.prisma, scope.stationId);
    const byId = new Map(own.map((bike) => [bike.id, bike]));

    for (const bikeId of seenIds) {
      if (!byId.has(bikeId)) {
        const row = await this.bikeReadQuery().first({ id: bikeId });
        if (row) {
          byId.set(bikeId, row);
        }
      }
    }

    // One station's bikes: merged from two queries, so paged in memory.
    const views = [...byId.values()].map((bike) => toBikeReadView(bike)).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return pageRows(views, page);
  }

  async findOne(id: number, ctx: ReadScopeContext): Promise<BikeReadView> {
    const bike = await this.bikeReadQuery().first({ id });

    if (!bike) {
      throw new NotFoundException(`Bike with id ${id} not found`);
    }

    const scope = bikeReadScope(ctx);
    if (scope.mode === 'unrestricted') {
      return toBikeReadView(bike);
    }
    if (scope.mode === 'fleet') {
      const ownerId = await resolveFleetOwnerId(
        this.prisma,
        scope.actorUserId,
        scope.actorType,
      );
      if (bike.ownerId !== ownerId) {
        denyOrNotFoundForScopedRead(ctx, 'not_owner');
      }
      return toBikeReadView(bike);
    }

    if (scope.mode === 'agent') {
      if (bike.userId !== scope.userId) {
        denyOrNotFoundForScopedRead(ctx, 'not_owner');
      }
      return toBikeReadView(bike);
    }

    if (bike.userId === scope.userId) {
      return toBikeReadView(bike);
    }

    const seenIds = await bikeIdsSeenAtStation(this.prisma, scope.stationId);
    if (!seenIds.includes(bike.id)) {
      denyOrNotFoundForScopedRead(ctx, 'wrong_station');
    }
    return toBikeReadView(bike);
  }

  async create(data: CreateBikeDto): Promise<BikeReadView> {
    if (data.userId != null && data.ownerId == null) {
      apiBadRequest(BikesCodes.assignOwnerBeforeRider);
    }

    if (data.ownerId != null) {
      const owner = await this.prisma.db.orm.public.Owner.first({ id: data.ownerId });
      if (!owner) {
        apiBadRequest(BikesCodes.ownerNotFound, { params: { ownerId: data.ownerId } });
      }
    }

    if (data.userId != null) {
      await assertUserActiveForAssignment(this.prisma, data.userId);
    }
    if (data.userId != null && data.ownerId != null) {
      await assertRiderBelongsToOwner(this.prisma, data.userId, data.ownerId);
    }

    if (data.userId != null && data.currentBatteryId == null) {
      apiBadRequest(BikesCodes.riderRequiresBattery);
    }

    if (data.currentBatteryId != null && data.ownerId == null) {
      apiBadRequest(BikesCodes.warehouseNoBatteryOnCreate);
    }

    if (data.currentBatteryId != null) {
      apiBadRequest(BikesCodes.batteryViaSwapOnly);
    }

    try {
      return await this.prisma.db.transaction(async (tx) => {
        const bike = await tx.orm.public.Bike.create({
            plateNumber: data.plateNumber,
            chassisNumber: data.chassisNumber,
            serialNumber: data.serialNumber,
            model: data.model,
            image: data.image,
            status: bikeStatusForAssignment({ ownerId: data.ownerId, userId: data.userId }),
            ownerId: data.ownerId ?? null,
            userId: data.userId,
            currentBatteryId: data.currentBatteryId,
          });

        await syncBikeInventory(tx, bike);

        return this.presentBikeRead(bike.id, tx);
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        apiBadRequest(BikesCodes.duplicateIdentity);
      }

      throw error;
    }
  }

  /**
   * A rider is on one bike at a time (Bike.userId is unique): before putting them on `bikeId`,
   * release whatever other bike they ride back to its owner.
   */
  async releaseRiderFromOtherBike(tx: Tx, userId: number, bikeId: number): Promise<void> {
    const previous = await tx.orm.public.Bike.where({ userId }).first();
    if (!previous || previous.id === bikeId) {
      return;
    }
    const released = await tx.orm.public.Bike.where({ id: previous.id }).update({
      userId: null,
      status: bikeStatusForAssignment({ ownerId: previous.ownerId, userId: null }),
    });
    if (released) {
      await syncBikeInventory(tx, released);
    }
  }

  async update(id: number, data: UpdateBikeDto, ctx: ReadScopeContext): Promise<BikeReadView> {
    const existing = await this.findOne(id, ctx);
    const previousImage = existing.image;

    const nextOwnerId = data.ownerId === undefined ? existing.ownerId : data.ownerId;
    if (data.ownerId != null) {
      const owner = await this.prisma.db.orm.public.Owner.first({ id: data.ownerId });
      if (!owner) {
        apiBadRequest(BikesCodes.ownerNotFound, { params: { ownerId: data.ownerId } });
      }
    }

    const nextUserId = data.userId === undefined ? existing.userId : data.userId;
    if (nextUserId != null && nextOwnerId == null) {
      apiBadRequest(BikesCodes.assignOwnerBeforeRider);
    }
    if (nextUserId != null) {
      await assertUserActiveForAssignment(this.prisma, nextUserId);
    }
    if (nextUserId != null && nextOwnerId != null) {
      await assertRiderBelongsToOwner(this.prisma, nextUserId, nextOwnerId);
    }
    const nextBatteryId =
      data.currentBatteryId === undefined ? existing.currentBatteryId : data.currentBatteryId;
    if (nextOwnerId == null && nextBatteryId != null) {
      apiBadRequest(BikesCodes.warehouseNoBattery);
    }

    if (data.currentBatteryId !== undefined && data.currentBatteryId !== existing.currentBatteryId) {
      apiBadRequest(BikesCodes.batteryViaSwapOnly);
    }

    if (nextUserId != null && nextBatteryId == null) {
      apiBadRequest(BikesCodes.riderRequiresBattery);
    }

    const nextShape = {
      id: existing.id,
      ownerId: nextOwnerId,
      userId: nextUserId,
      currentBatteryId: nextBatteryId,
    };
    // Owner/rider changes drive the status; otherwise an explicit status edit is kept.
    const assignmentChanged = nextOwnerId !== existing.ownerId || nextUserId !== existing.userId;
    const nextStatus = assignmentChanged ? bikeStatusForAssignment(nextShape) : data.status;

    const returningToWarehouse =
      bikeBelongsInInventory(nextShape) && !bikeBelongsInInventory(existing);

    try {
      const bike = await this.prisma.db.transaction(async (tx) => {
        if (returningToWarehouse) {
          await assertBikeMayReturnToWarehouse(tx, existing);
        }

        if (nextUserId != null && nextUserId !== existing.userId) {
          await this.releaseRiderFromOtherBike(tx, nextUserId, id);
        }

        const updated = await tx.orm.public.Bike.where({ id }).update(
            withoutUndefined({
              plateNumber: data.plateNumber,
              chassisNumber: data.chassisNumber,
              serialNumber: data.serialNumber,
              model: data.model,
              image: data.image,
              status: nextStatus,
              ownerId: data.ownerId === undefined ? undefined : data.ownerId,
              userId: data.userId === undefined ? undefined : data.userId,
              currentBatteryId: data.currentBatteryId,
            }),
          );

        if (!updated) {
          throw new NotFoundException(`Bike with id ${id} not found`);
        }

        await syncBikeInventory(tx, updated);
        return this.presentBikeRead(id, tx);
      });

      if (data.image !== undefined) {
        this.uploadsService.replaceStoredImageUrl(previousImage, data.image);
      }

      return bike;
    } catch (error) {
      if (isUniqueViolation(error)) {
        apiBadRequest(BikesCodes.duplicateIdentity);
      }

      throw error;
    }
  }

  async remove(id: number, ctx: ReadScopeContext): Promise<BikeReadView> {
    const existing = await this.findOne(id, ctx);

    const bike = await this.prisma.db.orm.public.Bike.where({ id }).delete();

    if (!bike) {
      throw new NotFoundException(`Bike with id ${id} not found`);
    }

    this.uploadsService.deleteStoredImageUrlBestEffort(existing.image);

    return existing;
  }
}
