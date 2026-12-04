import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { apiBadRequest } from '../errors/api-error.js';
import { StationsCodes } from '../errors/codes.js';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { denyOrNotFoundForScopedRead, stationReadFilter } from '../auth/read-scope.js';
import { isUniqueViolation, withoutUndefined } from '../prisma/errors.js';
import type { Station } from '../prisma/types.js';
import { PrismaService } from '../prisma.service.js';
import { buildSwapReadQuery } from '../swaps/swap-read.query.js';
import { toSwapReadView } from '../swaps/swap-read-view.js';
import {
  toStationBatterySummary,
  toStationDetailView,
  toStationListView,
  type StationDetailView,
  type StationListView,
} from './station-read-view.js';
import { CreateStationDto } from './create-station.dto.js';
import { formatStationCode, nextStationSequenceFromCodes } from './station-code.js';
import { UploadsService } from '../uploads/uploads.service.js';
import { UpdateStationDto } from './update-station.dto.js';

const CREATE_CODE_MAX_ATTEMPTS = 5;

export type StationAvailableBattery = {
  id: number;
  serialNumber: string;
  soc: number;
  soh: number | null;
  voltage: number | null;
  cycleCount: number | null;
};

@Injectable()
export class StationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadsService: UploadsService,
  ) {}

  private stationListQuery() {
    return this.prisma.db.orm.public.Station.include('operators');
  }

  private async stationTransactions(stationId: number) {
    const rows = await buildSwapReadQuery(this.prisma.db)
      .where({ stationId })
      .orderBy((swap) => swap.createdAt.desc())
      .all();
    return rows.map((row) => toSwapReadView(row));
  }

  private async stationListCounts(
    stationIds: number[],
  ): Promise<Map<number, { batteryCount: number; transactionCount: number }>> {
    const counts = new Map<number, { batteryCount: number; transactionCount: number }>();
    for (const id of stationIds) {
      counts.set(id, { batteryCount: 0, transactionCount: 0 });
    }

    if (stationIds.length === 0) {
      return counts;
    }

    await Promise.all(
      stationIds.map(async (stationId) => {
        const [batteries, transactions] = await Promise.all([
          this.prisma.db.orm.public.Battery.where({ stationId }).all(),
          this.prisma.db.orm.public.SwapTransaction.where({ stationId }).all(),
        ]);
        counts.set(stationId, {
          batteryCount: batteries.length,
          transactionCount: transactions.length,
        });
      }),
    );

    return counts;
  }

  async findAll(ctx: ReadScopeContext): Promise<StationListView[]> {
    const filter = stationReadFilter(ctx);

    const ordered = this.stationListQuery().orderBy(
      (station) => station.createdAt.desc(),
    );

    const rows = filter.unrestricted
      ? await ordered.all()
      : await ordered.where({ id: filter.stationId }).all();

    const counts = await this.stationListCounts(rows.map((station) => station.id));

    return rows.map((station) =>
      toStationListView(station, counts.get(station.id)),
    );
  }

  async findAvailableBatteries(
    stationId: number,
    ctx: ReadScopeContext,
  ): Promise<StationAvailableBattery[]> {
    await this.findOne(stationId, ctx);

    const rows = await this.prisma.db.orm.public.Battery.where({
      stationId,
      status: 'available',
    })
      .orderBy([(battery) => battery.updatedAt.asc(), (battery) => battery.id.asc()])
      .all();

    return rows.map((battery) => ({
      id: battery.id,
      serialNumber: battery.serialNumber,
      soc: battery.soc,
      soh: battery.soh,
      voltage: battery.voltage,
      cycleCount: battery.cycleCount,
    }));
  }

  async findOne(id: number, ctx: ReadScopeContext): Promise<StationDetailView> {
    const station = await this.prisma.db.orm.public.Station.include('operators').first({ id });

    if (!station) {
      throw new NotFoundException(`Station with id ${id} not found`);
    }

    const filter = stationReadFilter(ctx);
    if (!filter.unrestricted && station.id !== filter.stationId) {
      denyOrNotFoundForScopedRead(ctx, 'wrong_station');
    }

    const [batteries, transactions] = await Promise.all([
      this.prisma.db.orm.public.Battery.where({ stationId: id })
        .orderBy([(battery) => battery.serialNumber.asc()])
        .all(),
      this.stationTransactions(id),
    ]);

    return toStationDetailView(
      station,
      batteries.map((battery) => toStationBatterySummary(battery)),
      transactions,
    );
  }

  async previewNextCode(ctx: ReadScopeContext): Promise<{ code: string }> {
    if (!stationReadFilter(ctx).unrestricted) {
      throw new ForbiddenException('Insufficient scope to preview station codes');
    }
    const code = await this.allocateNextStationCode();
    return { code };
  }

  async create(data: CreateStationDto): Promise<StationListView> {
    for (let attempt = 0; attempt < CREATE_CODE_MAX_ATTEMPTS; attempt++) {
      const code = await this.allocateNextStationCode();

      try {
        const created = await this.prisma.db.orm.public.Station.create({
          code,
          name: data.name,
          address: data.address,
          latitude: data.latitude,
          longitude: data.longitude,
          status: data.status ?? 'active',
          chargingCapacity: data.chargingCapacity ?? 0,
          model: data.model,
          photo: data.photo,
        });
        return toStationListView(created);
      } catch (error) {
        if (isUniqueViolation(error) && attempt < CREATE_CODE_MAX_ATTEMPTS - 1) {
          continue;
        }

        if (isUniqueViolation(error)) {
          apiBadRequest(StationsCodes.uniqueCodeFailed);
        }

        throw error;
      }
    }

    apiBadRequest(StationsCodes.uniqueCodeFailed);
  }

  async update(id: number, data: UpdateStationDto, ctx: ReadScopeContext): Promise<StationListView> {
    const existing = await this.findOne(id, ctx);
    const previousPhoto = existing.photo;

    try {
      const station = await this.prisma.db.orm.public.Station.where({ id }).update(
        withoutUndefined({
          name: data.name,
          address: data.address,
          latitude: data.latitude,
          longitude: data.longitude,
          status: data.status,
          chargingCapacity: data.chargingCapacity,
          model: data.model,
          photo: data.photo,
        }),
      );

      if (!station) {
        throw new NotFoundException(`Station with id ${id} not found`);
      }

      if (data.photo !== undefined) {
        this.uploadsService.replaceStoredImageUrl(previousPhoto, data.photo);
      }

      const withOperators = await this.prisma.db.orm.public.Station.include('operators').first({
        id: station.id,
      });
      return toStationListView(withOperators ?? station);
    } catch (error) {
      if (isUniqueViolation(error)) {
        apiBadRequest(StationsCodes.duplicateCode);
      }

      throw error;
    }
  }

  async remove(id: number, ctx: ReadScopeContext): Promise<StationListView> {
    const existing = await this.findOne(id, ctx);

    const station = await this.prisma.db.orm.public.Station.where({ id }).delete();

    if (!station) {
      throw new NotFoundException(`Station with id ${id} not found`);
    }

    this.uploadsService.deleteStoredImageUrlBestEffort(existing.photo);

    return toStationListView(existing, {
      batteryCount: existing.batteries.length,
      transactionCount: existing.transactions.length,
    });
  }

  private async allocateNextStationCode(): Promise<string> {
    const stations = await this.prisma.db.orm.public.Station.all();

    try {
      const sequence = nextStationSequenceFromCodes(stations.map((station) => station.code));
      return formatStationCode(sequence);
    } catch (error) {
      if (error instanceof RangeError) {
        apiBadRequest(StationsCodes.invalidUpdate, {
          message: error instanceof Error ? error.message : String(error),
        });
      }

      throw error;
    }
  }
}
