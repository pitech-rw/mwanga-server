import { bikeStatusForAssignment } from '../bikes/bike-status.js';
import { Injectable, NotFoundException } from '@nestjs/common';
import { DEFAULT_CURRENCY } from '../config/default-currency.js';
import { apiBadRequest } from '../errors/api-error.js';
import { OwnersCodes } from '../errors/codes.js';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { denyOrNotFoundForScopedRead, ownerReadScope } from '../auth/read-scope.js';
import { asNumeric, isUniqueViolation, withoutUndefined } from '../prisma/errors.js';
import type { Owner } from '../prisma/types.js';
import { PrismaService } from '../prisma.service.js';
import { toOwnerReadView, type OwnerReadView } from './owner-read-view.js';
import { assertUserActiveForAssignment } from '../users/assert-user-active.js';
import { CreateOwnerDto } from './create-owner.dto.js';
import { UpdateOwnerDto } from './update-owner.dto.js';

@Injectable()
export class OwnersService {
  constructor(private readonly prisma: PrismaService) {}

  private ownerQuery() {
    return this.prisma.db.orm.public.Owner.include('portalUser').include('wallet');
  }

  private mapOwners(
    rows: Awaited<ReturnType<ReturnType<typeof this.ownerQuery>['all']>>,
  ): OwnerReadView[] {
    return rows.map((row) => toOwnerReadView(row));
  }

  private async presentOwner(id: number): Promise<OwnerReadView> {
    const row = await this.ownerQuery().first({ id });
    if (!row) {
      throw new NotFoundException(`Owner with id ${id} not found`);
    }
    return toOwnerReadView(row);
  }

  async findAll(ctx: ReadScopeContext): Promise<OwnerReadView[]> {
    const scope = ownerReadScope(ctx);
    const ordered = this.ownerQuery().orderBy((owner) => owner.createdAt.desc());

    if (scope.mode === 'unrestricted') {
      return this.mapOwners(await ordered.all());
    }

    return this.mapOwners(await ordered.where({ userId: scope.userId }).all());
  }

  async findOne(id: number, ctx: ReadScopeContext): Promise<OwnerReadView> {
    const owner = await this.ownerQuery().first({ id });

    if (!owner) {
      throw new NotFoundException(`Owner with id ${id} not found`);
    }

    const scope = ownerReadScope(ctx);
    if (scope.mode === 'portal' && owner.userId !== scope.userId) {
      denyOrNotFoundForScopedRead(ctx, 'not_owner');
    }

    return toOwnerReadView(owner);
  }

  async create(data: CreateOwnerDto): Promise<OwnerReadView> {
    if (data.isRider && data.userId == null) {
      apiBadRequest(OwnersCodes.riderNeedsAccount);
    }
    if (data.userId != null) {
      const user = await this.prisma.db.orm.public.User.first({ id: data.userId });
      if (!user) {
        apiBadRequest(OwnersCodes.userNotFound, { params: { userId: data.userId } });
      }
      if (user.type !== 'owner') {
        apiBadRequest(OwnersCodes.portalUserMustBeOwner);
      }
      if (user.ownerId != null) {
        apiBadRequest(OwnersCodes.portalUserMustNotHaveOwnerId);
      }
      await assertUserActiveForAssignment(this.prisma, data.userId);
    }

    try {
      return await this.prisma.db.transaction(async (tx) => {
        const owner = await tx.orm.public.Owner.include('portalUser').include('wallet').create({
            name: data.name,
            email: data.email,
            phone: data.phone,
            status: data.status ?? 'active',
            userId: data.userId,
            isRider: data.isRider ?? false,
          });

        await tx.orm.public.Wallet.create({
          ownerId: owner.id,
          balance: asNumeric(0),
          currency: DEFAULT_CURRENCY,
        });

        if (data.bikes?.length) {
          for (const bike of data.bikes) {
            await tx.orm.public.Bike.create({
              plateNumber: bike.plateNumber,
              chassisNumber: bike.chassisNumber,
              serialNumber: bike.serialNumber,
              model: bike.model,
              status: bikeStatusForAssignment({ ownerId: owner.id, userId: null }),
              ownerId: owner.id,
            });
          }
        }

        const loaded = await tx.orm.public.Owner.include('portalUser').include('wallet').first({
          id: owner.id,
        });

        if (!loaded) {
          throw new NotFoundException(`Owner with id ${owner.id} not found`);
        }

        return toOwnerReadView(loaded);
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        apiBadRequest(OwnersCodes.duplicateIdentity);
      }
      throw error;
    }
  }

  async update(id: number, data: UpdateOwnerDto, ctx: ReadScopeContext): Promise<OwnerReadView> {
    const existing = await this.findOne(id, ctx);

    const nextUserId = data.userId !== undefined ? data.userId : existing.userId;
    const nextIsRider = data.isRider ?? existing.isRider;
    if (nextIsRider && nextUserId == null) {
      apiBadRequest(OwnersCodes.riderNeedsAccount);
    }

    if (data.userId !== undefined && data.userId != null) {
      const user = await this.prisma.db.orm.public.User.first({ id: data.userId });
      if (!user) {
        apiBadRequest(OwnersCodes.userNotFound, { params: { userId: data.userId } });
      }
      if (user.type !== 'owner') {
        apiBadRequest(OwnersCodes.portalUserMustBeOwner);
      }
      await assertUserActiveForAssignment(this.prisma, data.userId);
    }

    try {
      const owner = await this.ownerQuery()
        .where({ id })
        .update(
          withoutUndefined({
            name: data.name,
            email: data.email,
            phone: data.phone,
            status: data.status,
            userId: data.userId,
            isRider: data.isRider,
          }),
        );

      if (!owner) {
        throw new NotFoundException(`Owner with id ${id} not found`);
      }

      return this.presentOwner(id);
    } catch (error) {
      if (isUniqueViolation(error)) {
        apiBadRequest(OwnersCodes.duplicatePortalUser);
      }
      throw error;
    }
  }

  async remove(id: number, ctx: ReadScopeContext): Promise<OwnerReadView> {
    const existing = await this.findOne(id, ctx);

    // Sales are commercial records (and ledger-backed); an owner who bought bikes stays on file.
    const sale = await this.prisma.db.orm.public.Sale.where({ ownerId: id }).first();
    if (sale) {
      apiBadRequest(OwnersCodes.hasSales, { params: { saleNumber: sale.saleNumber } });
    }

    const owner = await this.prisma.db.orm.public.Owner.where({ id }).delete();

    if (!owner) {
      throw new NotFoundException(`Owner with id ${id} not found`);
    }

    return existing;
  }
}
