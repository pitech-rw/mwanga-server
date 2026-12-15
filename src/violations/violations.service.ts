import { Injectable, NotFoundException } from '@nestjs/common';
import { apiBadRequest } from '../errors/api-error.js';
import { ViolationsCodes } from '../errors/codes.js';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { denyOrNotFoundForScopedRead, violationReadScope } from '../auth/read-scope.js';
import { isUniqueViolation, withoutUndefined } from '../prisma/errors.js';
import type { Violation, ViolationSeverity, ViolationStatus } from '../prisma/types.js';
import { PrismaService } from '../prisma.service.js';
import { CreateViolationDto } from './create-violation.dto.js';
import { UploadsService } from '../uploads/uploads.service.js';
import { UpdateViolationDto } from './update-violation.dto.js';
import { listPage, pageRows, type Page, type PageRequest } from '../pagination/pagination.js';

@Injectable()
export class ViolationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadsService: UploadsService,
  ) {}

  private violationQuery() {
    return this.prisma.db.orm.public.Violation.include('reporter')
      .include('offender')
      .include('station');
  }

  private mergeViolationsById(rows: Violation[]): Violation[] {
    const byId = new Map<number, Violation>();
    for (const row of rows) {
      byId.set(row.id, row);
    }
    return [...byId.values()].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async findAll(ctx: ReadScopeContext, page: PageRequest | null = null): Promise<Page<Violation>> {
    const scope = violationReadScope(ctx);

    if (scope.mode === 'unrestricted') {
      return listPage(this.violationQuery(), page);
    }

    // Scoped to one user (and their station): merged from several queries, so paged in memory.
    if (scope.mode === 'participant') {
      const asReporter = await this.violationQuery().where({ reporterId: scope.userId }).all();
      const asOffender = await this.violationQuery().where({ offenderId: scope.userId }).all();
      return pageRows(this.mergeViolationsById([...asReporter, ...asOffender]), page);
    }

    const atStation = await this.violationQuery().where({ stationId: scope.stationId }).all();
    const asReporter = await this.violationQuery().where({ reporterId: scope.userId }).all();
    const asOffender = await this.violationQuery().where({ offenderId: scope.userId }).all();
    return pageRows(this.mergeViolationsById([...atStation, ...asReporter, ...asOffender]), page);
  }

  async findOne(id: number, ctx: ReadScopeContext) {
    const violation = await this.violationQuery().first({ id });

    if (!violation) {
      throw new NotFoundException(`Violation with id ${id} not found`);
    }

    const scope = violationReadScope(ctx);
    if (scope.mode === 'unrestricted') {
      return violation;
    }

    if (scope.mode === 'participant') {
      if (violation.reporterId !== scope.userId && violation.offenderId !== scope.userId) {
        denyOrNotFoundForScopedRead(ctx, 'not_participant');
      }
      return violation;
    }

    const atTheirStation = violation.stationId != null && violation.stationId === scope.stationId;
    const involved =
      violation.reporterId === scope.userId || violation.offenderId === scope.userId;
    if (!atTheirStation && !involved) {
      denyOrNotFoundForScopedRead(ctx, 'wrong_station');
    }

    return violation;
  }

  private async assertUserExists(id: number, label: string) {
    const user = await this.prisma.db.orm.public.User.first({ id });

    if (!user) {
      apiBadRequest(ViolationsCodes.entityNotFound, { params: { label, id } });
    }
  }

  private async assertStationExists(id: number) {
    const station = await this.prisma.db.orm.public.Station.first({ id });

    if (!station) {
      apiBadRequest(ViolationsCodes.stationNotFound, { params: { id } });
    }
  }

  async create(data: CreateViolationDto) {
    await this.assertUserExists(data.reporterId, 'Reporter');
    await this.assertUserExists(data.offenderId, 'Offender');

    if (data.stationId !== undefined) {
      await this.assertStationExists(data.stationId);
    }

    try {
      return await this.violationQuery().create({
        trackId: data.trackId,
        title: data.title,
        reason: data.reason,
        image: data.image,
        status: (data.status ?? 'open') as ViolationStatus,
        severity: (data.severity ?? 'medium') as ViolationSeverity,
        occurredAt: new Date(data.occurredAt),
        stationId: data.stationId,
        reporterId: data.reporterId,
        offenderId: data.offenderId,
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        apiBadRequest(ViolationsCodes.duplicateTrackId);
      }

      throw error;
    }
  }

  async update(id: number, data: UpdateViolationDto, ctx: ReadScopeContext) {
    const existing = await this.findOne(id, ctx);
    const previousImage = existing.image;

    if (data.reporterId !== undefined) {
      await this.assertUserExists(data.reporterId, 'Reporter');
    }

    if (data.offenderId !== undefined) {
      await this.assertUserExists(data.offenderId, 'Offender');
    }

    if (data.stationId !== undefined) {
      await this.assertStationExists(data.stationId);
    }

    try {
      const violation = await this.prisma.db.orm.public.Violation.where({ id })
        .include('reporter')
        .include('offender')
        .include('station')
        .update(
          withoutUndefined({
            trackId: data.trackId,
            title: data.title,
            reason: data.reason,
            image: data.image,
            status: data.status as ViolationStatus | undefined,
            severity: data.severity as ViolationSeverity | undefined,
            occurredAt: data.occurredAt === undefined ? undefined : new Date(data.occurredAt),
            stationId: data.stationId,
            reporterId: data.reporterId,
            offenderId: data.offenderId,
          }),
        );

      if (!violation) {
        throw new NotFoundException(`Violation with id ${id} not found`);
      }

      if (data.image !== undefined) {
        this.uploadsService.replaceStoredImageUrl(previousImage, data.image);
      }

      return violation;
    } catch (error) {
      if (isUniqueViolation(error)) {
        apiBadRequest(ViolationsCodes.duplicateTrackId);
      }

      throw error;
    }
  }

  async remove(id: number, ctx: ReadScopeContext) {
    const existing = await this.findOne(id, ctx);

    const violation = await this.prisma.db.orm.public.Violation.where({ id }).delete();

    if (!violation) {
      throw new NotFoundException(`Violation with id ${id} not found`);
    }

    this.uploadsService.deleteStoredImageUrlBestEffort(existing.image);

    return violation;
  }
}
