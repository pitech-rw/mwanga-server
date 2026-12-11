import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { buildBatterySerialReadQuery } from '../batteries/battery-read.query.js';
import { assertCardUsable } from '../cards/card-usability.js';
import { toBatteryReadView, type BatteryReadView } from '../batteries/battery-read-view.js';
import { apiBadRequest } from '../errors/api-error.js';
import { SwapsCodes } from '../errors/codes.js';
import { PrismaService } from '../prisma.service.js';
import { requireSwapOperator } from './require-swap-operator.js';

export type NfcTapCardView = {
  id: number;
  serialNumber: string;
  type: string;
  status: string;
  expiresAt: Date | null;
};

/** Same payload as **GET /batteries/serial/:serial** for the pack on the rider's bike, plus the tapped card. */
export type NfcTapView = BatteryReadView & { card: NfcTapCardView };

@Injectable()
export class SwapStartService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Resolves a tapped NFC card to rider → bike → mounted pack, so the operator can start a swap.
   * Card must be active, unexpired and assigned to an active rider (or linked owner) who has a bike with a pack.
   */
  async lookupByNfcToken(token: string, actor: AuthenticatedUser): Promise<NfcTapView> {
    const normalized = token.trim();
    if (normalized === '') {
      apiBadRequest(SwapsCodes.nfcTokenRequired);
    }

    if (!actor.adminBypass && (actor.type !== 'swapper' || actor.stationId == null)) {
      throw new ForbiddenException('Only a swapper assigned to a station may start a swap');
    }

    const card = await this.prisma.db.orm.public.NfcCard.first({ token: normalized });
    if (!card) {
      throw new NotFoundException('No NFC card found for this token');
    }
    assertCardUsable(card);
    if (card.userId == null) {
      apiBadRequest(SwapsCodes.cardUnassigned);
    }

    const rider = await requireSwapOperator(this.prisma, card.userId);

    const bike = await this.prisma.db.orm.public.Bike.first({ userId: rider.id });
    if (!bike) {
      apiBadRequest(SwapsCodes.riderNoBike);
    }
    if (bike.currentBatteryId == null) {
      apiBadRequest(SwapsCodes.bikeNoMountedPack);
    }

    const battery = await buildBatterySerialReadQuery(this.prisma.db).first({ id: bike.currentBatteryId });
    if (!battery) {
      throw new NotFoundException(`Battery with id ${bike.currentBatteryId} not found`);
    }

    return {
      ...toBatteryReadView(battery),
      card: {
        id: card.id,
        serialNumber: card.serialNumber,
        type: card.type,
        status: card.status,
        expiresAt: card.expiresAt,
      },
    };
  }
}
