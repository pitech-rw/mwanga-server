import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { apiBadRequest } from '../errors/api-error.js';
import { WarehousesCodes } from '../errors/codes.js';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { isUnrestrictedRead } from '../auth/read-scope.js';
import { isUniqueViolation, withoutUndefined } from '../prisma/errors.js';
import type { Warehouse } from '../prisma/types.js';
import { PrismaService } from '../prisma.service.js';
import { CreateWarehouseDto } from './create-warehouse.dto.js';
import { UpdateWarehouseDto } from './update-warehouse.dto.js';
import {
  formatWarehouseCode,
  nextWarehouseSequenceFromCodes,
} from './warehouse-code.js';

const CREATE_CODE_MAX_ATTEMPTS = 5;

export type WarehouseListView = Warehouse & { itemCount: number };

@Injectable()
export class WarehousesService {
  constructor(private readonly prisma: PrismaService) {}

  private assertWarehouseRead(ctx: ReadScopeContext): void {
    if (!isUnrestrictedRead(ctx)) {
      throw new ForbiddenException('Insufficient scope to read warehouses');
    }
  }

  private async itemCounts(warehouseIds: number[]): Promise<Map<number, number>> {
    const counts = new Map<number, number>();
    for (const id of warehouseIds) {
      counts.set(id, 0);
    }
    if (warehouseIds.length === 0) {
      return counts;
    }

    await Promise.all(
      warehouseIds.map(async (warehouseId) => {
        const items = await this.prisma.db.orm.public.InventoryItem.where({ warehouseId }).all();
        counts.set(warehouseId, items.length);
      }),
    );

    return counts;
  }

  private async allocateNextCode(): Promise<string> {
    const rows = await this.prisma.db.orm.public.Warehouse.all();
    const sequence = nextWarehouseSequenceFromCodes(rows.map((row) => row.code));
    return formatWarehouseCode(sequence);
  }

  async findAll(ctx: ReadScopeContext): Promise<WarehouseListView[]> {
    this.assertWarehouseRead(ctx);
    const rows = await this.prisma.db.orm.public.Warehouse.orderBy((row) =>
      row.name.asc(),
    ).all();
    const counts = await this.itemCounts(rows.map((row) => row.id));
    return rows.map((row) => ({ ...row, itemCount: counts.get(row.id) ?? 0 }));
  }

  async findOne(id: number, ctx: ReadScopeContext): Promise<WarehouseListView> {
    this.assertWarehouseRead(ctx);
    const warehouse = await this.prisma.db.orm.public.Warehouse.first({ id });
    if (!warehouse) {
      throw new NotFoundException(`Warehouse with id ${id} not found`);
    }
    const counts = await this.itemCounts([id]);
    return { ...warehouse, itemCount: counts.get(id) ?? 0 };
  }

  async previewNextCode(ctx: ReadScopeContext): Promise<{ code: string }> {
    this.assertWarehouseRead(ctx);
    return { code: await this.allocateNextCode() };
  }

  async create(data: CreateWarehouseDto, ctx: ReadScopeContext): Promise<WarehouseListView> {
    this.assertWarehouseRead(ctx);

    for (let attempt = 0; attempt < CREATE_CODE_MAX_ATTEMPTS; attempt++) {
      const code = await this.allocateNextCode();
      try {
        const created = await this.prisma.db.orm.public.Warehouse.create({
          code,
          name: data.name,
          address: data.address,
          latitude: data.latitude,
          longitude: data.longitude,
          phone: data.phone,
          status: data.status ?? 'active',
          notes: data.notes,
        });
        return { ...created, itemCount: 0 };
      } catch (error) {
        if (isUniqueViolation(error) && attempt < CREATE_CODE_MAX_ATTEMPTS - 1) {
          continue;
        }
        throw error;
      }
    }

    apiBadRequest(WarehousesCodes.uniqueCodeFailed);
  }

  async update(id: number, data: UpdateWarehouseDto, ctx: ReadScopeContext): Promise<WarehouseListView> {
    await this.findOne(id, ctx);

    const warehouse = await this.prisma.db.orm.public.Warehouse.where({ id }).update(
      withoutUndefined({
        name: data.name,
        address: data.address,
        latitude: data.latitude,
        longitude: data.longitude,
        phone: data.phone,
        status: data.status,
        notes: data.notes,
      }),
    );

    if (!warehouse) {
      throw new NotFoundException(`Warehouse with id ${id} not found`);
    }

    const counts = await this.itemCounts([id]);
    return { ...warehouse, itemCount: counts.get(id) ?? 0 };
  }

  async remove(id: number, ctx: ReadScopeContext): Promise<WarehouseListView> {
    const existing = await this.findOne(id, ctx);
    if (existing.itemCount > 0) {
      apiBadRequest(WarehousesCodes.hasStock);
    }

    const deleted = await this.prisma.db.orm.public.Warehouse.where({ id }).delete();
    if (!deleted) {
      throw new NotFoundException(`Warehouse with id ${id} not found`);
    }

    return existing;
  }
}