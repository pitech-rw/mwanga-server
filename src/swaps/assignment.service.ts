import { Injectable, NotFoundException } from '@nestjs/common';
import { apiBadRequest } from '../errors/api-error.js';
import {
  calculateSwapFeeAtAssign,
  calculateSwapFeeFromSoc,
  getSwapMaxIncomingSoc,
  parseOperatorSocPercent,
} from '../config/swap-fee.config.js';
import { SwapsCodes, UploadsCodes } from '../errors/codes.js';
import { asNumeric } from '../prisma/errors.js';
import type { SwapStatus } from '../prisma/types.js';
import { PrismaService } from '../prisma.service.js';
import { batteryStatusAtStation } from '../batteries/battery-status.js';
import { AssignBatteryDto } from './assign-battery.dto.js';
import { recordBatteryReading } from './record-battery-reading.js';
import { assertRiderBelongsToOwner } from '../fleet/fleet-rules.js';
import { LedgerService } from '../ledger/ledger.service.js';
import { requireSwapOperator } from './require-swap-operator.js';
import { requireSwapper } from './require-swapper.js';
import { statusTimestampsForTransition } from './swap-status-timestamps.js';
import type { CompleteSwapDto } from './complete-swap.dto.js';
import { UploadsService } from '../uploads/uploads.service.js';

type Tx = Parameters<Parameters<PrismaService['db']['transaction']>[0]>[0];

type SwapCustody = {
  bikeId: number;
  stationId: number;
  oldBatteryId: number | null;
  newBatteryId: number | null;
};

@Injectable()
export class AssignmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly uploadsService: UploadsService,
  ) {}

  private swapQuery() {
    return this.prisma.db.orm.public.SwapTransaction.include('user')
      .include('bike')
      .include('station')
      .include('card')
      .include('swapper')
      .include('oldBattery')
      .include('newBattery')
      .include('readings');
  }

  private assertVerificationPhotoPresent(photoUrl: string | null | undefined): void {
    if (!photoUrl?.trim()) {
      apiBadRequest(SwapsCodes.verificationPhotoRequired);
    }
  }

  private async assertSwapFeeFinalized(swapId: number): Promise<void> {
    const outReading = await this.prisma.db.orm.public.BatteryReading.where({
      swapTransactionId: swapId,
      direction: 'out',
    }).first();

    if (!outReading) {
      apiBadRequest(SwapsCodes.feeQuoteNotFinalized);
    }
  }

  /** Ensures scanned serial is the pack currently on the bike (assign guard). */
  private async assertIncomingSerialMatchesBike(bikeId: number, serialNumber: string): Promise<void> {
    const bike = await this.prisma.db.orm.public.Bike.where({ id: bikeId })
      .include('currentBattery')
      .first();

    if (!bike) {
      throw new NotFoundException(`Bike with id ${bikeId} not found`);
    }

    const normalizedSerial = serialNumber.trim();
    if (normalizedSerial === '') {
      apiBadRequest(SwapsCodes.incomingSerialRequired);
    }

    const incoming = await this.prisma.db.orm.public.Battery.where({
      serialNumber: normalizedSerial,
    }).first();

    if (!incoming) {
      throw new NotFoundException('No battery found with this serial number');
    }

    if (incoming.id !== bike.currentBatteryId) {
      apiBadRequest(SwapsCodes.incomingSerialMismatch);
    }
  }

  private normalizeSerial(serial: string | undefined, code: (typeof SwapsCodes)[keyof typeof SwapsCodes]): string {
    const normalized = serial?.trim() ?? '';
    if (normalized === '') {
      apiBadRequest(code);
    }
    return normalized;
  }

  async assignBattery(dto: AssignBatteryDto) {
    await requireSwapper(this.prisma, dto.swapperId);

    const rider = await requireSwapOperator(this.prisma, dto.userId);

    const bike = await this.prisma.db.orm.public.Bike.where({ id: dto.bikeId })
      .include('currentBattery')
      .first();

    if (!bike) {
      throw new NotFoundException(`Bike with id ${dto.bikeId} not found`);
    }

    const station = await this.prisma.db.orm.public.Station.first({ id: dto.stationId });

    if (!station) {
      throw new NotFoundException(`Station with id ${dto.stationId} not found`);
    }

    if (bike.currentBatteryId == null) {
      apiBadRequest(SwapsCodes.bikeNoMountedPack);
    }

    const incomingSerial = this.normalizeSerial(
      dto.incomingBatterySerialNumber,
      SwapsCodes.incomingSerialRequired,
    );
    const outgoingSerial = this.normalizeSerial(
      dto.outgoingBatterySerialNumber,
      SwapsCodes.outgoingSerialRequired,
    );

    if (incomingSerial.toLowerCase() === outgoingSerial.toLowerCase()) {
      apiBadRequest(SwapsCodes.outgoingIncomingSame);
    }

    await this.assertIncomingSerialMatchesBike(dto.bikeId, incomingSerial);

    if (bike.userId !== rider.id) {
      apiBadRequest(SwapsCodes.userNotOnBike);
    }

    if (bike.ownerId == null) {
      apiBadRequest(SwapsCodes.bikeNoFleetOwner);
    }
    await assertRiderBelongsToOwner(this.prisma, rider.id, bike.ownerId);

    const activeCard = rider.nfcCards.find((card) => card.status === 'active');
    if (!activeCard) {
      apiBadRequest(SwapsCodes.riderNoCard);
    }

    const availableBattery = await this.prisma.db.orm.public.Battery.where({
      stationId: dto.stationId,
      status: 'available',
      serialNumber: outgoingSerial,
    }).first();

    if (!availableBattery) {
      apiBadRequest(SwapsCodes.batteryNotAvailableAtStation);
    }

    const incomingPack = bike.currentBattery;
    if (!incomingPack) {
      apiBadRequest(SwapsCodes.bikeNoMountedPack);
    }

    const maxIncomingSoc = getSwapMaxIncomingSoc();
    if (dto.incomingSoc > maxIncomingSoc) {
      apiBadRequest(SwapsCodes.incomingSocTooHigh);
    }

    const feeQuoteAtAssign = calculateSwapFeeAtAssign(dto.incomingSoc);

    const riderWallet = await this.prisma.db.orm.public.Wallet.where({ userId: rider.id }).first();
    if (!riderWallet) {
      apiBadRequest(SwapsCodes.riderWalletMissing);
    }

    const assignedAt = new Date();

    const swap = await this.prisma.db.transaction(async (tx) => {
      const reserved = await tx.orm.public.Battery.where({
        id: availableBattery.id,
        stationId: dto.stationId,
        status: 'available',
      }).first();

      if (!reserved) {
        apiBadRequest(SwapsCodes.batteryNotAvailableAtStation);
      }

      const created = await tx.orm.public.SwapTransaction.include('user')
        .include('bike')
        .include('station')
        .include('card')
        .include('swapper')
        .include('oldBattery')
        .include('newBattery')
        .create({
          userId: rider.id,
          bikeId: bike.id,
          stationId: station.id,
          cardId: activeCard.id,
          swapperId: dto.swapperId,
          oldBatteryId: bike.currentBatteryId,
          newBatteryId: availableBattery.id,
          status: 'assigned',
          paymentStatus: 'pending',
          fee: asNumeric(0),
          walletBalanceAfter: asNumeric(riderWallet.balance),
          notes: dto.notes ?? 'Battery assigned by system',
          batteryPercentagePhotoUrl: '',
          ...statusTimestampsForTransition('assigned', assignedAt),
        });

      await recordBatteryReading(tx, created.id, bike.currentBatteryId, 'in', dto.incomingSoc);

      const updatedBattery = await tx.orm.public.Battery.where({
        id: availableBattery.id,
        status: 'available',
      }).update({
        status: 'offline',
        stationId: dto.stationId,
      });

      if (!updatedBattery) {
        apiBadRequest(SwapsCodes.batteryNotAvailableAtStation);
      }

      await tx.orm.public.AuditLog.create({
        swapTransactionId: created.id,
        entityType: 'swap',
        entityId: created.id,
        actor: 'system',
        action: 'battery_assigned',
        details: `Battery ${availableBattery.serialNumber} assigned to rider ${rider.id} at station ${station.code}`,
      });

      const recorded = await tx.orm.public.SwapTransaction.include('user')
        .include('bike')
        .include('station')
        .include('card')
        .include('swapper')
        .include('oldBattery')
        .include('newBattery')
        .include('readings')
        .first({ id: created.id });

      if (!recorded) {
        throw new NotFoundException(`Swap transaction with id ${created.id} not found`);
      }

      return recorded;
    });

    return {
      assignment: {
        swapId: swap.id,
        userId: rider.id,
        bikeId: bike.id,
        stationId: station.id,
        batteryId: availableBattery.id,
        serialNumber: availableBattery.serialNumber,
        status: swap.status,
        soc: availableBattery.soc,
        soh: availableBattery.soh,
        stationCode: station.code,
        cardId: activeCard.id,
        feeQuote: {
          ...feeQuoteAtAssign,
          currency: riderWallet.currency,
        },
      },
      swap,
    };
  }

  async uploadBatteryPercentagePhoto(
    swapId: number,
    file: Express.Multer.File | undefined,
    outgoingSocRaw: unknown,
  ) {
    if (!file) {
      apiBadRequest(UploadsCodes.photoRequired);
    }

    const outgoingSoc = parseOperatorSocPercent(outgoingSocRaw);

    const loaded = await this.swapQuery().where({ id: swapId }).first();

    if (!loaded) {
      throw new NotFoundException(`Swap transaction with id ${swapId} not found`);
    }

    if (loaded.status !== 'assigned') {
      apiBadRequest(SwapsCodes.swapPhotoInvalidState);
    }

    if (loaded.newBatteryId == null) {
      apiBadRequest(SwapsCodes.batteryNotAvailableAtStation);
    }

    const inReading = await this.prisma.db.orm.public.BatteryReading.where({
      swapTransactionId: swapId,
      direction: 'in',
    }).first();

    if (!inReading) {
      apiBadRequest(SwapsCodes.swapFeeQuoteInvalid);
    }

    const feeQuote = calculateSwapFeeFromSoc(inReading.soc, outgoingSoc);

    const riderWallet = await this.prisma.db.orm.public.Wallet.where({ userId: loaded.userId }).first();
    if (!riderWallet) {
      apiBadRequest(SwapsCodes.riderWalletMissing);
    }

    const { path } = await this.uploadsService.saveSwapVerificationPhoto(file);

    const previous = loaded.batteryPercentagePhotoUrl;

    await this.prisma.db.transaction(async (tx) => {
      const row = await tx.orm.public.SwapTransaction.where({ id: swapId }).update({
        batteryPercentagePhotoUrl: path,
        fee: asNumeric(feeQuote.fee),
      });

      if (!row) {
        throw new NotFoundException(`Swap transaction with id ${swapId} not found`);
      }

      await recordBatteryReading(tx, swapId, loaded.newBatteryId, 'out', outgoingSoc);
    });

    const updated = await this.swapQuery().where({ id: swapId }).first();

    if (!updated) {
      throw new NotFoundException(`Swap transaction with id ${swapId} not found`);
    }

    this.uploadsService.replaceStoredImageUrl(previous, path);

    await this.prisma.db.orm.public.AuditLog.create({
      swapTransactionId: swapId,
      entityType: 'swap',
      entityId: swapId,
      actor: 'system',
      action: 'battery_percentage_photo_uploaded',
      details: `Verification photo and outgoing SOC ${outgoingSoc}% stored for swap ${swapId}; fee ${feeQuote.fee}`,
    });

    return {
      swap: updated,
      feeQuote: {
        ...feeQuote,
        currency: riderWallet.currency,
        feeFinalized: true as const,
      },
    };
  }

  async completeSwap(
    swapId: number,
    action: 'collected' | 'installed' | 'completed' | 'failed' | 'cancelled',
    dto: CompleteSwapDto = {},
  ) {
    const loaded = await this.swapQuery().where({ id: swapId }).first();

    if (!loaded) {
      throw new NotFoundException(`Swap transaction with id ${swapId} not found`);
    }

  if (action === 'collected' || action === 'installed' || action === 'completed') {
      this.assertVerificationPhotoPresent(loaded.batteryPercentagePhotoUrl);
      await this.assertSwapFeeFinalized(swapId);
    }

    const nextStatus: SwapStatus =
      action === 'collected'
        ? 'collected'
        : action === 'installed'
          ? 'installed'
          : action === 'completed'
            ? 'completed'
            : action === 'failed'
              ? 'failed'
              : 'cancelled';

    return this.prisma.db.transaction(async (tx) => {
      if (dto.swapperId !== undefined) {
        await requireSwapper(this.prisma, dto.swapperId);
      }

      if (action === 'completed' && loaded.paymentStatus !== 'captured') {
        const riderWallet = await tx.orm.public.Wallet.where({ userId: loaded.userId }).first();
        if (!riderWallet) {
          apiBadRequest(SwapsCodes.riderWalletMissing);
        }

        const fee = Number(loaded.fee);
        const paymentReference = `MWANGA-${loaded.id}-${Date.now()}`;

        if (fee > 0) {
          const { walletBalanceAfter } = await this.ledger.captureSwapFeeInTx(tx, {
            walletId: riderWallet.id,
            amount: fee,
            swapTransactionId: swapId,
          });

          await tx.orm.public.SwapTransaction.where({ id: swapId }).update({
            paymentStatus: 'captured',
            paymentReference,
            walletBalanceAfter: asNumeric(walletBalanceAfter),
          });
        } else {
          const refreshed = await tx.orm.public.Wallet.first({ id: riderWallet.id });
          await tx.orm.public.SwapTransaction.where({ id: swapId }).update({
            paymentStatus: 'captured',
            paymentReference,
            walletBalanceAfter: asNumeric(refreshed?.balance ?? riderWallet.balance),
          });
        }
      }

      const updatedSwap = await tx.orm.public.SwapTransaction.where({ id: swapId })
        .include('user')
        .include('bike')
        .include('station')
        .include('card')
        .include('swapper')
        .include('oldBattery')
        .include('newBattery')
        .include('readings')
        .update({
          status: nextStatus,
          ...(dto.swapperId !== undefined ? { swapperId: dto.swapperId } : {}),
          ...statusTimestampsForTransition(nextStatus),
        });

      if (!updatedSwap) {
        throw new NotFoundException(`Swap transaction with id ${swapId} not found`);
      }

      await tx.orm.public.AuditLog.create({
        swapTransactionId: swapId,
        entityType: 'swap',
        entityId: swapId,
        actor: 'system',
        action,
        details: `Swap ${swapId} moved to status ${nextStatus}`,
      });

      if (action === 'completed') {
        await this.transferCustody(tx, updatedSwap);
      }

      if (action === 'failed' || action === 'cancelled') {
        await this.releaseIssuedBattery(tx, updatedSwap);
      }

      const settled = await tx.orm.public.SwapTransaction.where({ id: swapId })
        .include('user')
        .include('bike')
        .include('station')
        .include('card')
        .include('swapper')
        .include('oldBattery')
        .include('newBattery')
        .include('readings')
        .first();

      if (!settled) {
        throw new NotFoundException(`Swap transaction with id ${swapId} not found`);
      }

      return settled;
    });
  }

  private async transferCustody(tx: Tx, swap: SwapCustody) {
    if (swap.oldBatteryId != null && swap.oldBatteryId === swap.newBatteryId) {
      apiBadRequest(SwapsCodes.sameBatteryReturnIssue);
    }

    if (swap.newBatteryId != null) {
      const otherBike = await tx.orm.public.Bike.where({
        currentBatteryId: swap.newBatteryId,
      }).first();

      if (otherBike && otherBike.id !== swap.bikeId) {
        apiBadRequest(SwapsCodes.batteryOnAnotherBike);
      }

      await tx.orm.public.Bike.where({ id: swap.bikeId }).update({
        currentBatteryId: swap.newBatteryId,
      });

      await tx.orm.public.Battery.where({ id: swap.newBatteryId }).update({
        stationId: null,
        status: 'in_use',
      });
    } else if (swap.oldBatteryId != null) {
      await tx.orm.public.Bike.where({ id: swap.bikeId }).update({
        currentBatteryId: null,
      });
    }

    if (swap.oldBatteryId != null) {
      await tx.orm.public.Battery.where({ id: swap.oldBatteryId }).update({
        stationId: swap.stationId,
        status: 'charging',
      });
    }
  }

  private async releaseIssuedBattery(tx: Tx, swap: SwapCustody) {
    if (swap.newBatteryId == null) {
      return;
    }

    const pack = await tx.orm.public.Battery.first({ id: swap.newBatteryId });
    const soc = pack?.soc ?? 100;

    await tx.orm.public.Battery.where({ id: swap.newBatteryId }).update({
      stationId: swap.stationId,
      status: batteryStatusAtStation(soc),
    });
  }
}