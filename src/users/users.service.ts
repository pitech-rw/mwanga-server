import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { apiBadRequest } from '../errors/api-error.js';
import { UsersCodes } from '../errors/codes.js';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { assertCanReadUserId, isUnrestrictedRead } from '../auth/read-scope.js';
import { assertOwnerTypeInvariant } from '../fleet/fleet-rules.js';
import {
  assertUserInFleet,
  resolveFleetOwnerId,
} from '../fleet/resolve-fleet.js';
import { DEFAULT_CURRENCY } from '../config/default-currency.js';
import { asNumeric } from '../prisma/errors.js';
import type { UserTypeName } from '../auth/permission-catalog.js';
import { resolveRoleIdForType } from '../auth/user-type-alignment.js';
import { hashPassword } from '../auth/password.js';
import { VISIBLE_USER_WHERE } from '../erasure/erasure.constants.js';
import { presentSafeUser } from '../erasure/present-safe-user.js';
import { isUniqueViolation, withoutUndefined } from '../prisma/errors.js';
import type { SafeUser, UserType } from '../prisma/types.js';
import { PrismaService } from '../prisma.service.js';
import {
  assertMayManageAdminAccount,
  assertMayManageUserTypes,
  assertNotChangingOwnType,
} from './admin-account-guard.js';
import { assertUserActiveForAssignment } from './assert-user-active.js';
import { CreateUserDto } from './create-user.dto.js';
import type { RegisterRiderDto } from './register-rider.dto.js';
import { resolveSwapperStationId } from './swapper-station-assignment.js';
import { aggregateSwapperSwapStats, emptySwapperSwapStats } from './swapper-stats.js';
import { UploadsService } from '../uploads/uploads.service.js';
import { UpdateUserDto } from './update-user.dto.js';
import { listPage, mapPage, pageRows, type Page, type PageRequest } from '../pagination/pagination.js';

/**
 * An owner who rides (Owner.isRider) listed as a rider of their own fleet. They swap and get topped up through
 * the fleet wallet, so that is the row's wallet; `fleetOwner` is their own Owner record.
 */
function ownerRiderRow<
  U extends { id: number; isActive: boolean; erasedAt: Date | null; passwordHash?: string | null },
  W,
>(owner: { id: number; name: string; isRider: boolean; portalUser: U | null; wallet: W | null }) {
  const account = owner.portalUser;
  if (!owner.isRider || !account || !account.isActive || account.erasedAt != null) {
    return null;
  }
  return {
    ...presentSafeUser(account),
    directoryKind: 'rider' as const,
    ownerOperator: true,
    fleetOwner: { id: owner.id, name: owner.name },
    wallet: owner.wallet,
  };
}

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadsService: UploadsService,
  ) {}

  private userQuery() {
    return this.prisma.db.orm.public.User.include('role')
      .include('assignedStation')
      .include('fleetOwner')
      .where(VISIBLE_USER_WHERE);
  }

  /** Rider + fleet owner directory (`riders:read`). */
  async findRidersForAgent(ctx: ReadScopeContext): Promise<Record<string, unknown>[]> {
    if (ctx.user.type === 'owner' && !isUnrestrictedRead(ctx)) {
      const fleetOwnerId = await resolveFleetOwnerId(
        this.prisma,
        ctx.user.sub,
        'owner',
      );
      const riders = await this.prisma.db.orm.public.User.include('role')
        .include('riderWallet')
        .include('fleetOwner')
        .include('assignedBike')
        .where({ type: 'rider', ownerId: fleetOwnerId, isActive: true, ...VISIBLE_USER_WHERE })
        .orderBy((user) => user.createdAt.desc())
        .all();

      const riderRows: Record<string, unknown>[] = riders
        .filter((user) => user.riderWallet != null)
        .map((user) => ({
          ...presentSafeUser(user),
          directoryKind: 'rider' as const,
        }));

      const ownFleet = await this.prisma.db.orm.public.Owner.include('wallet')
        .include('portalUser', (user) => user.include('assignedBike'))
        .first({ id: fleetOwnerId });
      const selfRow = ownFleet ? ownerRiderRow(ownFleet) : null;
      if (selfRow) {
        riderRows.push(selfRow);
      }

      const label = (row: Record<string, unknown>) => {
        const first = typeof row.firstName === 'string' ? row.firstName : '';
        const last = typeof row.lastName === 'string' ? row.lastName : '';
        const name = [first, last].filter(Boolean).join(' ').trim();
        return name || (typeof row.username === 'string' ? row.username : '');
      };

      return [...riderRows].sort((a, b) =>
        label(a).localeCompare(label(b), undefined, { sensitivity: 'base' }),
      );
    }

    const [riders, owners] = await Promise.all([
      this.prisma.db.orm.public.User.include('role')
        .include('riderWallet')
        .include('fleetOwner')
        .include('assignedBike')
        .where({ type: 'rider', isActive: true, ...VISIBLE_USER_WHERE })
        .orderBy((user) => user.createdAt.desc())
        .all(),
      this.prisma.db.orm.public.Owner.include('wallet')
        .include('portalUser', (user) => user.include('assignedBike'))
        .orderBy((owner) => owner.createdAt.desc())
        .all(),
    ]);

    // Only registered riders (wallet opened via POST /users/riders) belong in the directory,
    // plus owners who ride their own fleet's bikes.
    const riderRows: Record<string, unknown>[] = riders
      .filter((user) => user.riderWallet != null)
      .map((user) => ({
        ...presentSafeUser(user),
        directoryKind: 'rider' as const,
      }));
    for (const owner of owners) {
      const row = ownerRiderRow(owner);
      if (row) {
        riderRows.push(row);
      }
    }

    const ownerRows = owners.map((owner) => ({
      directoryKind: 'owner' as const,
      id: owner.id,
      name: owner.name,
      email: owner.email,
      phone: owner.phone,
      status: owner.status,
      type: 'owner' as const,
      wallet: owner.wallet,
    }));

    const label = (row: Record<string, unknown>) => {
      if (row.directoryKind === 'owner') {
        return String(row.name ?? '');
      }
      const first = typeof row.firstName === 'string' ? row.firstName : '';
      const last = typeof row.lastName === 'string' ? row.lastName : '';
      const name = [first, last].filter(Boolean).join(' ').trim();
      return name || (typeof row.username === 'string' ? row.username : '');
    };

    return [...riderRows, ...ownerRows].sort((a, b) =>
      label(a).localeCompare(label(b), undefined, { sensitivity: 'base' }),
    );
  }

  /** Back-office Swappers directory: every swapper, their station, and swap counts. */
  async findSwappers(ctx: ReadScopeContext): Promise<Record<string, unknown>[]> {
    if (!isUnrestrictedRead(ctx)) {
      throw new ForbiddenException('Only back-office staff may list swappers');
    }

    const [swappers, swaps] = await Promise.all([
      this.prisma.db.orm.public.User.include('role')
        .include('assignedStation')
        .where({ type: 'swapper', ...VISIBLE_USER_WHERE })
        .all(),
      this.prisma.db.orm.public.SwapTransaction.select('swapperId', 'status', 'completedAt', 'createdAt')
        .where((swap) => swap.swapperId.isNotNull())
        .all(),
    ]);

    const stats = aggregateSwapperSwapStats(swaps);
    const name = (user: { firstName: string; lastName: string; username: string }) =>
      [user.firstName, user.lastName].filter(Boolean).join(' ').trim() || user.username;

    return [...swappers]
      .sort((a, b) => name(a).localeCompare(name(b), undefined, { sensitivity: 'base' }))
      .map((user) => {
        const station = user.assignedStation;
        return {
          ...presentSafeUser(user),
          assignedStation: station ? { id: station.id, code: station.code, name: station.name } : null,
          swapStats: stats.get(user.id) ?? emptySwapperSwapStats(),
        };
      });
  }

  async findAll(
    ctx: ReadScopeContext,
    filters?: { type?: UserType; activeOnly?: boolean; registered?: boolean },
    page: PageRequest | null = null,
  ): Promise<Page<SafeUser>> {
    if (ctx.user.type === 'owner' && !isUnrestrictedRead(ctx)) {
      const fleetOwnerId = await resolveFleetOwnerId(
        this.prisma,
        ctx.user.sub,
        'owner',
      );
      const riderWhere: { ownerId: number; isActive?: boolean; erasedAt: null } = {
        ownerId: fleetOwnerId,
        ...VISIBLE_USER_WHERE,
      };
      if (filters?.activeOnly) {
        riderWhere.isActive = true;
      }
      const users = await this.userQuery()
        .where(riderWhere)
        .orderBy((user) => user.createdAt.desc())
        .all();
      const proprietor = await this.userQuery().first({ id: ctx.user.sub });
      const proprietorRow =
        proprietor && (!filters?.activeOnly || proprietor.isActive)
          ? [presentSafeUser(proprietor)]
          : [];
      const list = [...proprietorRow, ...users.map((u) => presentSafeUser(u))];
      // One fleet's users, paged in memory. Unpaged, the proprietor stays first, as before. Paged,
      // pageRows re-sorts everything newest first, so the proprietor moves to its createdAt
      // position (usually the last page). This is deliberate: a cursor needs one consistent order,
      // so a row can't be pinned to the top. Clients load the owner from GET /auth/me instead.
      // Documented in README "Pagination".
      return pageRows(await this.filterRiderRegistration(list, filters?.registered), page);
    }

    if (!isUnrestrictedRead(ctx)) {
      const self = await this.userQuery().first({ id: ctx.user.sub });

      if (!self) {
        throw new NotFoundException(`User with id ${ctx.user.sub} not found`);
      }

      return pageRows([presentSafeUser(self)], page);
    }

    const where: { type?: UserType; isActive?: boolean; erasedAt: null } = {
      ...VISIBLE_USER_WHERE,
    };
    if (filters?.type !== undefined) {
      where.type = filters.type;
    }
    if (filters?.activeOnly) {
      where.isActive = true;
    }
    const base = this.userQuery().where(where);
    if (filters?.registered === undefined) {
      return mapPage(await listPage(base, page), (user) => presentSafeUser(user));
    }
    // `registered` is decided per rider from wallets in memory, so this filter pages in memory too.
    const users = await base.orderBy((user) => user.createdAt.desc()).all();
    return pageRows(
      await this.filterRiderRegistration(
        users.map((user) => presentSafeUser(user)),
        filters.registered,
      ),
      page,
    );
  }

  /** A rider is registered once POST /users/riders has opened their wallet. Non-riders pass through. */
  private async filterRiderRegistration(
    users: SafeUser[],
    registered: boolean | undefined,
  ): Promise<SafeUser[]> {
    if (registered === undefined || !users.some((user) => user.type === 'rider')) {
      return users;
    }
    const wallets = await this.prisma.db.orm.public.Wallet.all();
    const withWallet = new Set(
      wallets.map((wallet) => wallet.userId).filter((id): id is number => id != null),
    );
    return users.filter(
      (user) => user.type !== 'rider' || withWallet.has(user.id) === registered,
    );
  }

  async findOne(id: number, ctx: ReadScopeContext): Promise<SafeUser> {
    if (ctx.user.type === 'owner' && !isUnrestrictedRead(ctx)) {
      const fleetOwnerId = await resolveFleetOwnerId(
        this.prisma,
        ctx.user.sub,
        'owner',
      );
      if (id !== ctx.user.sub) {
        await assertUserInFleet(this.prisma, fleetOwnerId, id);
      }
    } else {
      assertCanReadUserId(ctx, id);
    }

    const user = await this.userQuery().first({ id });

    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }

    return presentSafeUser(user);
  }

  /** `ctx` is the acting user; omitted only by self sign-up, which never creates admins. */
  async create(data: CreateUserDto, ctx?: ReadScopeContext): Promise<SafeUser> {
    assertMayManageAdminAccount(ctx, data.type === 'admin');
    assertMayManageUserTypes(ctx, [data.type]);
    assertOwnerTypeInvariant(data.type as UserType, data.ownerId ?? null);

    if (data.type === 'rider' && data.ownerId != null) {
      const owner = await this.prisma.db.orm.public.Owner.first({ id: data.ownerId });
      if (!owner) {
        apiBadRequest(UsersCodes.ownerNotFound, { params: { ownerId: data.ownerId } });
      }
    }

    const roleId = await resolveRoleIdForType(this.prisma, data.type as UserTypeName);
    const passwordHash = await hashPassword(data.password);
    const stationId = await resolveSwapperStationId(this.prisma, {
      type: data.type as UserTypeName,
      stationId: data.stationId ?? null,
    });

    const creatingActive = data.isActive ?? true;
    if (
      !creatingActive &&
      (stationId != null || (data.type === 'rider' && data.ownerId != null))
    ) {
      apiBadRequest(UsersCodes.inactiveCannotAssignOnCreate);
    }

    try {
      // Owner accounts are only sign-in users here: the Owner record and fleet wallet are created
      // when the account is registered through POST /owners.
      // Riders get their wallet when registered through POST /users/riders, not on account creation.
      const user = await this.userQuery().create({
        username: data.username,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email.trim().toLowerCase(),
        phone: data.phone,
        address: data.address,
        image: data.image,
        nationalId: data.nationalId,
        type: data.type as UserType,
        roleId,
        ownerId: data.type === 'rider' ? data.ownerId : null,
        isActive: data.isActive ?? true,
        passwordHash,
        stationId: stationId ?? null,
      });
      return presentSafeUser(user);
    } catch (error) {
      if (isUniqueViolation(error)) {
        apiBadRequest(UsersCodes.duplicateIdentity);
      }

      throw error;
    }
  }

  /**
   * Registers an existing rider account (the counterpart of POST /owners for riders):
   * links the fleet owner and opens the rider's personal wallet in one transaction.
   */
  async registerRider(data: RegisterRiderDto): Promise<SafeUser> {
    const user = await this.prisma.db.orm.public.User.first({ id: data.userId });
    if (!user || user.erasedAt != null) {
      apiBadRequest(UsersCodes.userNotFound, { params: { userId: data.userId } });
    }
    if (user.type !== 'rider') {
      apiBadRequest(UsersCodes.mustBeRider);
    }
    await assertUserActiveForAssignment(this.prisma, data.userId);

    const owner = await this.prisma.db.orm.public.Owner.first({ id: data.ownerId });
    if (!owner) {
      apiBadRequest(UsersCodes.ownerNotFound, { params: { ownerId: data.ownerId } });
    }

    const updated = await this.prisma.db.transaction(async (tx) => {
      if (await tx.orm.public.Wallet.first({ userId: data.userId })) {
        apiBadRequest(UsersCodes.riderAlreadyRegistered);
      }

      const linked = await tx.orm.public.User.include('role')
        .include('assignedStation')
        .include('fleetOwner')
        .where({ id: data.userId })
        .update({ ownerId: data.ownerId });
      if (!linked) {
        throw new NotFoundException(`User with id ${data.userId} not found`);
      }

      await tx.orm.public.Wallet.create({
        userId: data.userId,
        balance: asNumeric(0),
        currency: DEFAULT_CURRENCY,
      });

      return linked;
    });

    return presentSafeUser(updated);
  }

  async update(id: number, data: UpdateUserDto, ctx: ReadScopeContext): Promise<SafeUser> {
    await this.findOne(id, ctx);

    const existing = await this.prisma.db.orm.public.User.first({ id });
    if (!existing) {
      throw new NotFoundException(`User with id ${id} not found`);
    }
    assertMayManageAdminAccount(ctx, existing.type === 'admin' || data.type === 'admin');
    assertMayManageUserTypes(ctx, [existing.type, data.type]);
    assertNotChangingOwnType(ctx, id, existing.type, data.type);

    let roleId: number | undefined;
    const nextType = (data.type ?? existing.type) as UserTypeName;
    if (data.type !== undefined) {
      roleId = await resolveRoleIdForType(this.prisma, data.type as UserTypeName);
    }

    let stationId: number | null | undefined;
    if (data.type !== undefined && data.type !== 'swapper') {
      stationId = null;
    } else if (data.stationId !== undefined) {
      stationId = await resolveSwapperStationId(this.prisma, {
        type: nextType,
        stationId: data.stationId,
      });
    }

    const reactivating = data.isActive === true && !existing.isActive;

    if (data.isActive === false && id === ctx.user.sub) {
      apiBadRequest(UsersCodes.cannotDeactivateSelf);
    }

    if (!existing.isActive && !reactivating) {
      const touched =
        data.username !== undefined ||
        data.firstName !== undefined ||
        data.lastName !== undefined ||
        data.email !== undefined ||
        data.phone !== undefined ||
        data.address !== undefined ||
        data.image !== undefined ||
        data.nationalId !== undefined ||
        data.type !== undefined ||
        data.password !== undefined ||
        data.stationId !== undefined ||
        data.ownerId !== undefined;
      if (touched) {
        apiBadRequest(UsersCodes.inactiveMustReactivateFirst);
      }
    }

    const nextOwnerId =
      data.ownerId !== undefined ? data.ownerId : existing.ownerId;
    assertOwnerTypeInvariant(nextType as UserType, nextOwnerId);
    if (nextType === 'rider' && nextOwnerId != null) {
      const owner = await this.prisma.db.orm.public.Owner.first({ id: nextOwnerId });
      if (!owner) {
        apiBadRequest(UsersCodes.ownerNotFound, { params: { ownerId: nextOwnerId } });
      }
    }

    const ownerIdPatch =
      nextType === 'rider'
        ? nextOwnerId
        : nextType === 'owner' || nextType === 'agent'
          ? null
          : data.ownerId !== undefined
            ? data.ownerId
            : existing.type !== 'rider' && existing.type !== 'owner' && existing.type !== 'agent'
              ? null
              : undefined;

    const nextActive = data.isActive !== undefined ? data.isActive : existing.isActive;
    if (nextActive && !existing.isActive && existing.passwordHash == null && data.password === undefined) {
      apiBadRequest(UsersCodes.reactivationRequiresPassword);
    }

    if (data.stationId !== undefined && data.stationId != null && !reactivating) {
      await assertUserActiveForAssignment(this.prisma, id);
    }
    if (
      data.ownerId !== undefined &&
      data.ownerId != null &&
      nextType === 'rider' &&
      !reactivating
    ) {
      await assertUserActiveForAssignment(this.prisma, id);
    }

    let passwordHash: string | undefined;
    if (data.password !== undefined) {
      passwordHash = await hashPassword(data.password);
    }

    let stationIdPatch = stationId;
    if (data.isActive === false) {
      stationIdPatch = null;
    }

    try {
      const user = await this.prisma.db.transaction(async (tx) => {
        const updated = await tx.orm.public.User.include('role')
          .include('assignedStation')
          .include('fleetOwner')
          .include('riderWallet')
          .where({ id })
          .update(
          withoutUndefined({
            username: data.username,
            firstName: data.firstName,
            lastName: data.lastName,
            email: data.email?.trim().toLowerCase(),
            phone: data.phone,
            address: data.address,
            image: data.image,
            nationalId: data.nationalId,
            type: data.type as UserType | undefined,
            roleId,
            isActive: data.isActive,
            passwordHash,
            stationId: stationIdPatch,
            ownerId: ownerIdPatch,
          }),
        );

        if (!updated) {
          throw new NotFoundException(`User with id ${id} not found`);
        }

        // Wallets are opened by registration (POST /users/riders, POST /owners), never by an edit.

        return updated;
      });

      if (data.image !== undefined) {
        this.uploadsService.replaceStoredImageUrl(existing.image, data.image);
      }

      return presentSafeUser(user);
    } catch (error) {
      if (isUniqueViolation(error)) {
        apiBadRequest(UsersCodes.duplicateIdentity);
      }

      throw error;
    }
  }

  async remove(id: number, ctx: ReadScopeContext): Promise<SafeUser> {
    const target = await this.findOne(id, ctx);
    assertMayManageAdminAccount(ctx, target.type === 'admin');

    if (id === ctx.user.sub) {
      apiBadRequest(UsersCodes.cannotDeactivateSelf);
    }

    const user = await this.userQuery().where({ id }).update({
      isActive: false,
      passwordHash: null,
      stationId: null,
    });

    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }

    return presentSafeUser(user);
  }
}
