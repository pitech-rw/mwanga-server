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

export type WarehouseStockCounts = { itemCount: number; bikeCount: number; batteryCount: number };

export type WarehouseListView = Warehouse & WarehouseStockCounts;

const EMPTY_COUNTS: WarehouseStockCounts = { itemCount: 0, bikeCount: 0, batteryCount: 0 };

@Injectable()
export class WarehousesService {
  constructor(private readonly prisma: PrismaService) {}

  private assertWarehouseRead(ctx: ReadScopeContext): void {
    if (!isUnrestrictedRead(ctx)) {
      throw new ForbiddenException('Insufficient scope to read warehouses');
    }
  }

  private async stockCounts(warehouseIds: number[]): Promise<Map<number, WarehouseStockCounts>> {
    const counts = new Map<number, WarehouseStockCounts>();
    for (const id of warehouseIds) {
      counts.set(id, { itemCount: 0, bikeCount: 0, batteryCount: 0 });
    }
    if (warehouseIds.length === 0) {
      return counts;
    }

    const groups = await this.prisma.db.orm.public.InventoryItem.where((row) =>
      row.warehouseId.in(warehouseIds),
    )
      .groupBy('warehouseId', 'kind')
      .aggregate((aggregate) => ({ total: aggregate.count() }));

    for (const group of groups) {
      const entry = counts.get(group.warehouseId);
      if (!entry) {
        continue;
      }
      entry.itemCount += group.total;
      if (group.kind === 'bike') {
        entry.bikeCount += group.total;
      } else if (group.kind === 'battery') {
        entry.batteryCount += group.total;
      }
    }

    return counts;
  }

  private async withCounts(warehouse: Warehouse): Promise<WarehouseListView> {
    const counts = await this.stockCounts([warehouse.id]);
    return { ...warehouse, ...(counts.get(warehouse.id) ?? EMPTY_COUNTS) };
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
    const counts = await this.stockCounts(rows.map((row) => row.id));
    return rows.map((row) => ({ ...row, ...(counts.get(row.id) ?? EMPTY_COUNTS) }));
  }

  async findOne(id: number, ctx: ReadScopeContext): Promise<WarehouseListView> {
    this.assertWarehouseRead(ctx);
    const warehouse = await this.prisma.db.orm.public.Warehouse.first({ id });
    if (!warehouse) {
      throw new NotFoundException(`Warehouse with id ${id} not found`);
    }
    return this.withCounts(warehouse);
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
        return { ...created, ...EMPTY_COUNTS };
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

    return this.withCounts(warehouse);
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