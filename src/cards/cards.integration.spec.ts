import '../load-env.js';
import { HttpException } from '@nestjs/common';
import { beforeAll, describe, expect, it } from 'vitest';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { db } from '../prisma/db.js';
import { PrismaService } from '../prisma.service.js';
import { SwapStartService } from '../swaps/swap-start.service.js';
import { CardsService } from './cards.service.js';

const errorCode = (error: unknown) =>
  ((error as HttpException).getResponse() as { code?: string }).code;

/** Real Postgres (DATABASE_URL). Use a disposable database. */
describe.sequential('CardsService block / unblock / unlink (integration)', { timeout: 120_000 }, () => {
  const prisma = { db } as PrismaService;
  const cards = new CardsService(prisma);
  const swapStart = new SwapStartService(prisma);
  const ref = `c${Date.now()}`;
  let seq = 0;
  const uniq = (label: string) => `${ref}-${label}-${++seq}`;
  let roleId: number;

  beforeAll(async () => {
    await db.connect({ url: process.env['DATABASE_URL']! });
    roleId = (await db.orm.public.Role.orderBy((r) => r.id.asc()).first())!.id;
  });

  /** Rider with a card and a bike carrying a pack, plus a swapper (tap) and an admin (card management). */
  async function scenario() {
    const n = uniq('sc');
    const mkUser = (type: 'rider' | 'swapper' | 'admin', extra: Record<string, unknown> = {}) =>
      db.orm.public.User.create({
        username: `${n}-${type}`,
        firstName: type,
        lastName: 't',
        email: `${n}-${type}@example.com`,
        type,
        roleId,
        isActive: true,
        ...extra,
      });

    const station = await db.orm.public.Station.create({ code: n, name: n });
    const swapper = await mkUser('swapper', { stationId: station.id });
    const admin = await mkUser('admin');
    const rider = await mkUser('rider');
    const card = await db.orm.public.NfcCard.create({
      token: n,
      serialNumber: n,
      type: 'x',
      status: 'active',
      userId: rider.id,
    });
    const pack = await db.orm.public.Battery.create({ serialNumber: `${n}-pack`, status: 'in_use', soc: 10 });
    await db.orm.public.Bike.create({
      plateNumber: n,
      serialNumber: n,
      model: 'm',
      userId: rider.id,
      currentBatteryId: pack.id,
    });

    const swapperActor: AuthenticatedUser = {
      sub: swapper.id,
      username: swapper.username,
      type: 'swapper',
      roleId,
      stationId: station.id,
      adminBypass: false,
    };
    const adminCtx: ReadScopeContext = {
      user: { sub: admin.id, username: admin.username, type: 'admin', roleId, stationId: null, adminBypass: true },
      isAdminBypass: true,
    };
    return { rider, card, swapperActor, adminCtx };
  }

  const auditActions = async (cardId: number) =>
    (await db.orm.public.AuditLog.where({ entityType: 'nfc_card', entityId: cardId }).all()).map((row) => row.action);

  it('block stops the tap; unblock restores it', async () => {
    const s = await scenario();

    const blocked = await cards.setStatus(s.card.id, 'blocked', s.adminCtx);
    expect(blocked.status).toBe('blocked');
    await expect(swapStart.lookupByNfcToken(s.card.token, s.swapperActor)).rejects.toSatisfy(
      (e) => errorCode(e) === 'swaps.cardInactive',
    );

    // Blocking again is a no-op (no second audit row).
    await cards.setStatus(s.card.id, 'blocked', s.adminCtx);

    const unblocked = await cards.setStatus(s.card.id, 'active', s.adminCtx);
    expect(unblocked.status).toBe('active');
    const view = await swapStart.lookupByNfcToken(s.card.token, s.swapperActor);
    expect(view.card.id).toBe(s.card.id);

    expect(await auditActions(s.card.id)).toEqual(['card_blocked', 'card_unblocked']);
  });

  it('unlink detaches the card from the rider and stops the tap', async () => {
    const s = await scenario();

    const unlinked = await cards.unlink(s.card.id, s.adminCtx);
    expect(unlinked.userId).toBeNull();
    expect(unlinked.status).toBe('active');
    await expect(swapStart.lookupByNfcToken(s.card.token, s.swapperActor)).rejects.toSatisfy(
      (e) => errorCode(e) === 'swaps.cardUnassigned',
    );
    await expect(cards.unlink(s.card.id, s.adminCtx)).rejects.toSatisfy(
      (e) => errorCode(e) === 'cards.cardNotLinked',
    );
    expect(await auditActions(s.card.id)).toEqual(['card_unlinked']);

    // Re-assign through the existing update path.
    await cards.update(s.card.id, { userId: s.rider.id }, s.adminCtx);
    await expect(swapStart.lookupByNfcToken(s.card.token, s.swapperActor)).resolves.toBeTruthy();
  });

  it('sets, reports and clears an expiry; rejects a past expiry on create', async () => {
    const s = await scenario();

    const past = new Date(Date.now() - 60_000).toISOString();
    const updated = await cards.update(s.card.id, { expiresAt: past }, s.adminCtx);
    expect(updated.expired).toBe(true);
    await expect(swapStart.lookupByNfcToken(s.card.token, s.swapperActor)).rejects.toSatisfy(
      (e) => errorCode(e) === 'swaps.cardExpired',
    );

    const cleared = await cards.update(s.card.id, { expiresAt: null }, s.adminCtx);
    expect([cleared.expiresAt, cleared.expired]).toEqual([null, false]);
    await expect(swapStart.lookupByNfcToken(s.card.token, s.swapperActor)).resolves.toBeTruthy();

    await expect(
      cards.create({ token: uniq('tok'), serialNumber: uniq('ser'), type: 'nfc', expiresAt: past }),
    ).rejects.toSatisfy((e) => errorCode(e) === 'cards.expiryInPast');
  });
});
