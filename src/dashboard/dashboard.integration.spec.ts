import '../load-env.js';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_CURRENCY } from '../config/default-currency.js';
import { newLedgerReference } from '../ledger/ledger-reference.js';
import { ensureSystemLedgerAccounts } from '../ledger/system-accounts.js';
import { db } from '../prisma/db.js';
import type { PrismaService } from '../prisma.service.js';
import { ReconciliationService } from '../reconciliation/reconciliation.service.js';
import { DashboardFinanceService } from './dashboard-finance.service.js';
import { DashboardOverviewService } from './dashboard-overview.service.js';
import { DashboardRidersService } from './dashboard-riders.service.js';
import { DashboardSalesService } from './dashboard-sales.service.js';
import { atParam, intParam } from './dashboard-sql.js';
import { DashboardStationsService } from './dashboard-stations.service.js';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type UserKind = 'rider' | 'agent' | 'owner' | 'swapper' | 'sales_manager';

const ROLLBACK = new Error('rollback');
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const d = (iso: string) => new Date(iso);
const ago = (ms: number) => new Date(Date.now() - ms);

function services(tx: Tx) {
  const prisma = { db: tx } as unknown as PrismaService;
  const reconciliation = new ReconciliationService(prisma);
  return {
    reconciliation,
    overview: new DashboardOverviewService(prisma, reconciliation),
    riders: new DashboardRidersService(prisma),
    stations: new DashboardStationsService(prisma),
    finance: new DashboardFinanceService(prisma, reconciliation),
    sales: new DashboardSalesService(prisma),
  };
}

/**
 * Real Postgres (DATABASE_URL). Every test runs in a transaction that is rolled back. Period figures
 * use a 2001 window no real data occupies, so they are asserted exactly; it has to be in the past,
 * because a period's "so far" stops at now. Live lists (state now) are global, so the tests only
 * look for their own rows in them.
 */
async function withRollback(fn: (s: ReturnType<typeof services>, tx: Tx) => Promise<void>) {
  try {
    await db.transaction(async (tx) => {
      await fn(services(tx), tx);
      throw ROLLBACK;
    });
  } catch (error) {
    if (error !== ROLLBACK) {
      throw error;
    }
  }
}

describe.sequential('Dashboard SQL aggregates (integration)', { timeout: 60_000 }, () => {
  const ref = `db${Date.now()}`;
  let roleId: number;
  let seq = 0;
  const savedEnv = { fee: process.env['SWAP_FULL_BATTERY_FEE'], maxSoc: process.env['SWAP_MAX_INCOMING_SOC'] };

  beforeAll(async () => {
    await db.connect({ url: process.env['DATABASE_URL']! });
    await ensureSystemLedgerAccounts(db);
    roleId = (await db.orm.public.Role.orderBy((r) => r.id.asc()).first())!.id;
  });

  afterEach(() => {
    for (const [key, value] of [
      ['SWAP_FULL_BATTERY_FEE', savedEnv.fee],
      ['SWAP_MAX_INCOMING_SOC', savedEnv.maxSoc],
    ] as const) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  function fixtures(tx: Tx) {
    const o = tx.orm.public;
    const user = (type: UserKind, extra: { createdAt?: Date; ownerId?: number; stationId?: number } = {}) => {
      const name = `${ref}-${type}-${++seq}`;
      return o.User.create({
        username: name,
        firstName: type,
        lastName: `n${seq}`,
        email: `${name}@example.com`,
        type,
        roleId,
        isActive: true,
        ...extra,
      });
    };
    return {
      o,
      user,
      station: () => o.Station.create({ code: `${ref}-st${++seq}`, name: `${ref} station ${seq}`, chargingCapacity: 4 }),
      battery: (extra: Record<string, unknown> = {}) => o.Battery.create({ serialNumber: `${ref}-bat${++seq}`, ...extra }),
      /** A rider (or owner who rides) with a bike and a card, ready to swap. */
      async rider(
        type: 'rider' | 'owner' = 'rider',
        extra: { createdAt?: Date; ownerId?: number } = {},
        card: { status?: string; expiresAt?: Date } = {},
      ) {
        const account = await user(type, extra);
        const bike = await o.Bike.create({ model: 'test', status: 'active', userId: account.id });
        const nfc = await o.NfcCard.create({
          token: `${ref}-tok${++seq}`,
          serialNumber: `${ref}-card${seq}`,
          type: 'rider',
          userId: account.id,
          ...card,
        });
        return { user: account, bike, card: nfc };
      },
      swap(
        rider: { user: { id: number }; bike: { id: number }; card: { id: number } },
        stationId: number,
        fields: Record<string, unknown>,
      ) {
        return o.SwapTransaction.create({
          userId: rider.user.id,
          bikeId: rider.bike.id,
          cardId: rider.card.id,
          stationId,
          ...fields,
        });
      },
      async ledger(
        kind: 'swap_fee' | 'swap_refund' | 'agent_topup' | 'bike_sale_payment' | 'bike_sale_refund',
        at: Date,
        lines: { direction: 'debit' | 'credit'; amount: string; walletId?: number; revenueAccountId?: number }[],
        extra: { swapTransactionId?: number; walletId?: number } = {},
      ) {
        const transaction = await o.LedgerTransaction.create({ reference: newLedgerReference(), kind, createdAt: at, ...extra });
        for (const line of lines) {
          await o.LedgerLine.create({ transactionId: transaction.id, ...line });
        }
        return transaction;
      },
      account: async (code: string) => (await o.RevenueAccount.where({ code }).first())!,
    };
  }

  it('overview: outcomes by their own timestamps, days in the viewer time zone, revenue from the Revenue report', async () => {
    await withRollback(async (s, tx) => {
      const f = fixtures(tx);
      const station = await f.station();
      const b1 = await f.battery({ capacity: 2 });
      const b2 = await f.battery({ capacity: 2 });
      const a = await f.rider();
      const b = await f.rider();

      const s1 = await f.swap(a, station.id, {
        status: 'completed',
        assignedAt: d('2001-01-01T07:50:00Z'),
        completedAt: d('2001-01-01T08:00:00Z'),
        incomingSoc: 10,
        outgoingSoc: 90,
        oldBatteryId: b1.id,
        newBatteryId: b2.id,
      });
      // 23:30 UTC on the 1st is 01:30 on the 2nd in Kigali (UTC+2).
      await f.swap(a, station.id, {
        status: 'completed',
        assignedAt: d('2001-01-01T23:20:00Z'),
        completedAt: d('2001-01-01T23:30:00Z'),
        incomingSoc: 20,
        outgoingSoc: 100,
        oldBatteryId: b2.id,
        newBatteryId: b1.id,
      });
      await f.swap(b, station.id, { status: 'failed', assignedAt: d('2001-01-02T09:50:00Z'), failedAt: d('2001-01-02T10:00:00Z') });
      await f.swap(b, station.id, { status: 'cancelled', cancelledAt: d('2001-01-03T10:00:00Z') });
      // Refunded since: still completed in the period.
      await f.swap(b, station.id, {
        status: 'reversed',
        assignedAt: d('2001-01-02T11:40:00Z'),
        completedAt: d('2001-01-02T12:00:00Z'),
        incomingSoc: 15,
        outgoingSoc: 95,
      });
      // `to` is exclusive.
      await f.swap(a, station.id, { status: 'completed', completedAt: d('2001-01-04T00:00:00Z'), incomingSoc: 0, outgoingSoc: 100 });

      const wallet = await f.o.Wallet.create({ userId: a.user.id, balance: '0.00', currency: DEFAULT_CURRENCY });
      await f.ledger(
        'swap_fee',
        d('2001-01-01T08:00:00Z'),
        [
          { direction: 'debit', amount: '0.94', walletId: wallet.id },
          { direction: 'credit', amount: '0.80', revenueAccountId: (await f.account('swap_fees')).id },
          { direction: 'credit', amount: '0.14', revenueAccountId: (await f.account('tax_payable')).id },
        ],
        { swapTransactionId: s1.id },
      );

      const query = { from: '2001-01-01T00:00:00Z', to: '2001-01-04T00:00:00Z', tz: 'Africa/Kigali', live: false };
      const report = await s.overview.overview(query, { money: true });

      expect(report.days).toBe(3);
      expect(report.swaps).toEqual({
        completed: 3,
        refunded: 1,
        failed: 1,
        cancelled: 1,
        completionRate: 0.6,
        perDay: 1,
        activeRiders: 2,
        perActiveRiderPerDay: 0.5,
        avgSocDelivered: 80,
        avgKwhDelivered: 1.6,
        kwhCoverage: 0.6667,
        medianMinutesToComplete: 10,
      });
      expect(report.daily).toEqual([
        { date: '2001-01-01', completed: 1, riders: 1, netRevenue: 0.8 },
        { date: '2001-01-02', completed: 2, riders: 2, netRevenue: 0 },
        { date: '2001-01-03', completed: 0, riders: 0, netRevenue: 0 },
        { date: '2001-01-04', completed: 0, riders: 0, netRevenue: 0 },
      ]);
      expect(report.hourly).toHaveLength(24);
      expect(report.hourly.filter((hour) => hour.completed > 0)).toEqual([
        { hour: 1, completed: 1 },
        { hour: 10, completed: 1 },
        { hour: 14, completed: 1 },
      ]);

      const revenuePage = await s.reconciliation.swapRevenue(query);
      expect(report.revenue).toEqual({
        netRevenue: revenuePage.totals.netRevenue,
        netVat: revenuePage.totals.netVat,
        perSwap: 0.27,
      });
      expect(report.revenue?.netRevenue).toBe(0.8);
      expect(report.live).toBeNull();

      const withoutMoney = await s.overview.overview(query, { money: false });
      expect(withoutMoney.revenue).toBeNull();
      expect(withoutMoney.daily.every((day) => day.netRevenue === null)).toBe(true);
    });
  });

  it('overview live: stations short of ready packs, packs charging untouched, swaps open too long', async () => {
    await withRollback(async (s, tx) => {
      const f = fixtures(tx);
      const station = await f.station();
      await f.battery({ stationId: station.id, status: 'available', soc: 95 });
      await f.battery({ stationId: station.id, status: 'charging', soc: 40 });
      const stale = await f.battery({ stationId: station.id, status: 'charging', soc: 30 });
      await tx.query(
        tx.raw.sql`UPDATE "public"."Battery" SET "updatedAt" = ${atParam(ago(5 * HOUR_MS))} WHERE "id" = ${intParam(stale.id)}`
          .affectedCount()
          .build(),
      );
      const rider = await f.rider();
      const stuck = await f.swap(rider, station.id, {
        status: 'assigned',
        createdAt: ago(45 * 60_000),
        assignedAt: ago(44 * 60_000),
      });
      const other = await f.rider();
      const recent = await f.swap(other, station.id, { status: 'initiated', createdAt: ago(5 * 60_000) });

      const report = await s.overview.overview({ from: '2001-01-01', to: '2001-01-02' }, { money: false });
      const live = report.live!;

      expect(live.lowStockStations).toContainEqual({
        stationId: station.id,
        code: station.code,
        name: station.name,
        ready: 1,
        charging: 2,
        staleCharging: 1,
      });
      expect(live.staleChargingStations).toContainEqual({
        stationId: station.id,
        code: station.code,
        name: station.name,
        staleCharging: 1,
      });
      const staleIds = live.openSwaps.staleSwaps.map((swap) => swap.swapId);
      expect(staleIds).toContain(stuck.id);
      expect(staleIds).not.toContain(recent.id);
      expect(live.openSwaps.open).toBeGreaterThanOrEqual(2);
      expect(live.openSwaps.staleSwaps.find((swap) => swap.swapId === stuck.id)?.minutesOpen).toBeGreaterThanOrEqual(45);
      // Ledger health reads the whole ledger, so it is on the Finance tab only.
      expect(live).not.toHaveProperty('ledger');
    });
  });

  it('riders: rolling active riders, sign-ups and first swaps, frequency and segments', async () => {
    await withRollback(async (s, tx) => {
      const f = fixtures(tx);
      const station = await f.station();
      const owner = await f.o.Owner.create({ name: `${ref} fleet` });
      const a = await f.rider('rider', { createdAt: d('2001-01-01T05:00:00Z') });
      const fleet = await f.rider('rider', { createdAt: d('2000-12-01T08:00:00Z'), ownerId: owner.id });
      const ownerRider = await f.rider('owner', { createdAt: d('2000-12-01T08:00:00Z') });

      const completedAt = async (rider: typeof a, at: string) =>
        f.swap(rider, station.id, { status: 'completed', completedAt: d(at), incomingSoc: 10, outgoingSoc: 90 });
      for (const at of [
        '2001-01-01T08:00:00Z',
        '2001-01-01T10:00:00Z',
        '2001-01-01T12:00:00Z',
        '2001-01-02T08:00:00Z',
        '2001-01-02T10:00:00Z',
        '2001-01-03T08:00:00Z',
        '2001-01-03T10:00:00Z',
      ]) {
        await completedAt(a, at);
      }
      await completedAt(fleet, '2001-01-01T08:00:00Z');
      for (let hour = 9; hour < 19; hour++) {
        await completedAt(ownerRider, `2001-01-01T${String(hour).padStart(2, '0')}:00:00Z`);
      }

      const report = await s.riders.riders({ from: '2001-01-01T00:00:00Z', to: '2001-01-04T00:00:00Z', live: false });

      expect(report.days).toBe(3);
      expect(report.active).toEqual({
        inPeriod: 3,
        day: 1, // only `a` swapped on the 3rd
        week: 3,
        month: 3,
        stickiness: 0.3333,
        swapsPerRiderPerDay: 2, // 18 swaps / 3 riders / 3 days
      });
      expect(report.acquisition).toEqual({
        registered: 1,
        registeredActivated: 1,
        activationRate: 1,
        firstSwaps: 3,
        medianDaysToFirstSwap: 31, // 0.1, 31 and 31.04 days
      });
      // Over 3 days: 1 swap is under one a day, 7 is two to three, 10 is three or more.
      expect(report.frequency).toEqual([
        { bucket: 'under1', riders: 1 },
        { bucket: '1to2', riders: 0 },
        { bucket: '2to3', riders: 1 },
        { bucket: '3plus', riders: 1 },
      ]);
      expect(report.segments).toEqual([
        { segment: 'independent', riders: 1, swaps: 7 },
        { segment: 'fleet', riders: 1, swaps: 1 },
        { segment: 'owner_rider', riders: 1, swaps: 10 },
      ]);
      expect(report.live).toBeNull();
    });
  });

  it('riders live: lapsed riders, wallets that cannot pay for a swap, idle bikes, riders with no usable card', async () => {
    await withRollback(async (s, tx) => {
      process.env['SWAP_FULL_BATTERY_FEE'] = '2';
      process.env['SWAP_MAX_INCOMING_SOC'] = '20';
      const f = fixtures(tx);
      const station = await f.station();
      // Lists are capped and most recent first, so these sort to the top whatever else the database holds:
      // `lapsed` went quiet just over a week ago; `regular` swapped a minute ago and cannot pay for the next.
      const lapsed = await f.rider('rider', {}, { status: 'blocked' });
      const regular = await f.rider('rider', {}, { expiresAt: new Date(Date.now() + 10 * DAY_MS) });
      await f.o.Wallet.create({ userId: lapsed.user.id, balance: '5.00', currency: DEFAULT_CURRENCY });
      await f.o.Wallet.create({ userId: regular.user.id, balance: '1.00', currency: DEFAULT_CURRENCY });
      const quietSince = ago(7 * DAY_MS + MINUTE_MS);
      await f.swap(lapsed, station.id, { status: 'completed', completedAt: quietSince, incomingSoc: 10, outgoingSoc: 90 });
      await f.swap(regular, station.id, { status: 'completed', completedAt: ago(MINUTE_MS), incomingSoc: 10, outgoingSoc: 90 });

      const live = (await s.riders.riders({ from: '2001-01-01', to: '2001-01-02' })).live!;

      expect(live.lapsed.riders.map((r) => r.userId)).toContain(lapsed.user.id);
      expect(live.lapsed.riders.map((r) => r.userId)).not.toContain(regular.user.id);
      expect(live.lapsed.riders.find((r) => r.userId === lapsed.user.id)).toMatchObject({
        name: lapsed.user.firstName + ' ' + lapsed.user.lastName,
        swaps: 1,
      });

      // (100 − 20)% of a 2.00 full-pack fee.
      expect(live.wallets.minimumBalance).toBe(1.6);
      const below = live.wallets.belowMinimum!.riders;
      expect(below.find((r) => r.userId === regular.user.id)).toMatchObject({ balance: 1 });
      expect(below.map((r) => r.userId)).not.toContain(lapsed.user.id);

      expect(live.bikes.idle.bikes.map((bike) => bike.bikeId)).toContain(lapsed.bike.id);
      expect(live.bikes.idle.bikes.map((bike) => bike.bikeId)).not.toContain(regular.bike.id);

      const noCard = live.cards.ridersWithoutUsableCard.riders.map((r) => r.userId);
      expect(noCard).toContain(lapsed.user.id);
      expect(noCard).not.toContain(regular.user.id);
      expect(live.cards.expiringSoon).toBeGreaterThanOrEqual(1);

      delete process.env['SWAP_FULL_BATTERY_FEE'];
      const unconfigured = (await s.riders.riders({ from: '2001-01-01', to: '2001-01-02' })).live!;
      expect(unconfigured.wallets).toMatchObject({ minimumBalance: null, belowMinimum: null });
    });
  });

  it('stations: per-station outcomes, revenue, incidents by pack model, and the replacement watchlist', async () => {
    await withRollback(async (s, tx) => {
      const f = fixtures(tx);
      const station = await f.station();
      const swapperA = await f.user('swapper', { stationId: station.id });
      const swapperB = await f.user('swapper', { stationId: station.id });
      const pack = await f.battery({ manufacturer: `${ref}-mfr`, model: 'X1', stationId: station.id, status: 'available' });
      const worn = await f.battery({ soh: 60, cycleCount: 900, stationId: station.id, status: 'charging' });
      const rider = await f.rider();

      const done = (swapperId: number, assigned: string, minutes: number, extra: Record<string, unknown> = {}) =>
        f.swap(rider, station.id, {
          status: 'completed',
          swapperId,
          assignedAt: d(assigned),
          completedAt: new Date(d(assigned).getTime() + minutes * 60_000),
          incomingSoc: 20,
          outgoingSoc: 90,
          newBatteryId: pack.id,
          ...extra,
        });
      const paid = await done(swapperA.id, '2001-01-01T08:00:00Z', 10);
      await done(swapperA.id, '2001-01-01T09:00:00Z', 20);
      const refunded = await done(swapperB.id, '2001-01-02T09:00:00Z', 30, { status: 'reversed', newBatteryId: null });
      await f.swap(rider, station.id, { status: 'failed', failedAt: d('2001-01-02T10:00:00Z') });
      await f.swap(rider, station.id, { status: 'cancelled', cancelledAt: d('2001-01-02T11:00:00Z') });

      const wallet = await f.o.Wallet.create({ userId: rider.user.id, balance: '0.00', currency: DEFAULT_CURRENCY });
      const revenueId = (await f.account('swap_fees')).id;
      await f.ledger(
        'swap_fee',
        d('2001-01-01T08:10:00Z'),
        [
          { direction: 'debit', amount: '0.80', walletId: wallet.id },
          { direction: 'credit', amount: '0.80', revenueAccountId: revenueId },
        ],
        { swapTransactionId: paid.id },
      );
      await f.ledger(
        'swap_refund',
        d('2001-01-02T12:00:00Z'),
        [
          { direction: 'debit', amount: '0.40', revenueAccountId: revenueId },
          { direction: 'credit', amount: '0.40', walletId: wallet.id },
        ],
        { swapTransactionId: refunded.id },
      );

      await f.o.Incident.create({
        trackId: `${ref}-inc`,
        batteryId: pack.id,
        stationId: station.id,
        reporterId: swapperA.id,
        status: 'damaged',
        createdAt: d('2001-01-02T00:00:00Z'),
        damagedAt: d('2001-01-02T06:00:00Z'),
      });

      const report = await s.stations.stations({ from: '2001-01-01T00:00:00Z', to: '2001-01-04T00:00:00Z' }, { money: true });

      expect(report.totals.completed).toBe(3);
      const row = report.stations.find((r) => r.stationId === station.id)!;
      expect(row).toMatchObject({
        completed: 3,
        refunds: 1,
        failed: 1,
        cancelled: 1,
        completionRate: 0.6,
        swappers: 2,
        share: 1,
        perDay: 1,
        swapsPerSwapperPerDay: 0.5,
        p50Minutes: 20,
        p90Minutes: 28,
        avgIncomingSoc: 20,
        avgOutgoingSoc: 90,
        netRevenue: 0.4,
      });
      expect(row.stock).toMatchObject({ packs: 2, ready: 1, charging: 1, operators: 2 });

      expect(report.incidents).toMatchObject({
        reported: 1,
        damaged: 1,
        dismissed: 0,
        medianHoursToDecision: 6,
        per1000Swaps: 333.33,
      });
      expect(report.incidents.byModel).toContainEqual({
        manufacturer: `${ref}-mfr`,
        model: 'X1',
        incidents: 1,
        swaps: 2,
        per1000Swaps: 500,
      });

      const watch = report.fleet!.replacementWatchlist.packs.find((p) => p.batteryId === worn.id);
      expect(watch).toMatchObject({ soh: 60, cycleCount: 900, location: 'station', stationName: station.name });

      const withoutMoney = await s.stations.stations({ from: '2001-01-01', to: '2001-01-04', live: false }, { money: false });
      expect(withoutMoney.stations.find((r) => r.stationId === station.id)).toMatchObject({ netRevenue: null, stock: null });
      expect(withoutMoney.fleet).toBeNull();
    });
  });

  it('finance: revenue as on the Revenue page, top-ups and commission, receipt/ledger mismatches, agents short of float', async () => {
    await withRollback(async (s, tx) => {
      const f = fixtures(tx);
      const agentUser = await f.user('agent');
      const agent = await f.o.Agent.create({ name: `${ref} agent`, status: 'active', userId: agentUser.id });
      const float = await f.o.Wallet.create({ agentId: agent.id, balance: '5.00', currency: DEFAULT_CURRENCY });
      const customer = await f.rider();
      const customerWallet = await f.o.Wallet.create({ userId: customer.user.id, balance: '0.00', currency: DEFAULT_CURRENCY });

      const receipt = async (ledgerTransactionId: number, at: Date, cash: string, extra: Record<string, unknown> = {}) =>
        f.o.AgentTopUpReceipt.create({
          receiptNumber: `${ref}-r${++seq}`,
          ledgerTransactionId,
          agentId: agent.id,
          actorUserId: agentUser.id,
          riderUserId: customer.user.id,
          walletId: customerWallet.id,
          currency: DEFAULT_CURRENCY,
          cashCollected: cash,
          walletCredit: cash,
          balanceBefore: '0.00',
          balanceAfter: cash,
          pricingVersion: 'test',
          document: '{}',
          createdAt: at,
          ...extra,
        });
      const topUp = (at: Date, amount: string) =>
        f.ledger('agent_topup', at, [{ direction: 'debit', amount, walletId: float.id }], { walletId: float.id });

      const inPeriod = await topUp(d('2001-01-02T09:00:00Z'), '30.00');
      await receipt(inPeriod.id, d('2001-01-02T09:00:00Z'), '30.00', {
        walletCredit: '31.00',
        discountAmount: '1.00',
        commissionAmount: '0.60',
        commissionRateBps: 200,
      });
      // Float that left the agent with no receipt for it.
      await topUp(d('2001-01-02T10:00:00Z'), '10.00');
      // Last week's pace: 70.00 collected, 10.00 a day, against 5.00 of float.
      const recent = await topUp(ago(DAY_MS), '70.00');
      await receipt(recent.id, ago(DAY_MS), '70.00');

      await f.ledger('swap_fee', d('2001-01-02T08:00:00Z'), [
        { direction: 'debit', amount: '1.00', walletId: customerWallet.id },
        { direction: 'credit', amount: '1.00', revenueAccountId: (await f.account('swap_fees')).id },
      ]);

      const query = { from: '2001-01-01T00:00:00Z', to: '2001-01-04T00:00:00Z' };
      const report = await s.finance.finance(query);
      const revenuePage = await s.reconciliation.swapRevenue(query);

      expect(report.revenue).toMatchObject({ net: revenuePage.totals.netRevenue, captured: 1, refunded: 0, refundRate: 0 });
      expect(report.daily).toEqual([
        { date: '2001-01-01', netRevenue: 0, refundedRevenue: 0 },
        { date: '2001-01-02', netRevenue: 1, refundedRevenue: 0 },
        { date: '2001-01-03', netRevenue: 0, refundedRevenue: 0 },
      ]);
      expect(report.topUps).toEqual({
        count: 1,
        cashCollected: 30,
        walletCredit: 31,
        promo: 1,
        tax: 0,
        commission: 0.6,
        commissionShareOfCash: 0.02,
        customers: 1,
      });
      expect(report.agents.receiptMismatches).toContainEqual({
        agentId: agent.id,
        name: `${ref} agent`,
        receiptCash: 30,
        ledgerCash: 40,
      });
      expect(report.agents.top.find((row) => row.agentId === agent.id)).toMatchObject({ topUps: 1, cashCollected: 30 });

      expect(report.live!.lowFloatAgents).toContainEqual({
        agentId: agent.id,
        name: `${ref} agent`,
        phone: null,
        floatOnHand: 5,
        avgDailyCash: 10,
      });
      expect(typeof report.live!.ledger.healthy).toBe('boolean');
      expect(report.live!.ledger.swapFeeMismatches).toBe(revenuePage.mismatches.length);
    });
  });

  it('sales: booked, handed over and collected in the period; buyers on credit who stopped riding', async () => {
    await withRollback(async (s, tx) => {
      const f = fixtures(tx);
      const owner = await f.o.Owner.create({ name: `${ref} buyer`, phone: '+250700000000' });
      const manager = await f.user('sales_manager');
      const bike = await f.o.Bike.create({ model: 'test', status: 'reserved', ownerId: owner.id });
      const quietBike = await f.o.Bike.create({ model: 'test', status: 'reserved', ownerId: owner.id });

      const terms = {
        ownerId: owner.id,
        salesManagerId: manager.id,
        paymentPlan: 'instalment' as const,
        listPrice: '1100.00',
        discountAmount: '100.00',
        totalPrice: '1000.00',
        depositAmount: '100.00',
        instalmentAmount: '10.00',
        instalmentFrequency: 'daily' as const,
        instalmentCount: 90,
        amountPaid: '100.00',
        status: 'delivered' as const,
      };
      const sold = await f.o.Sale.create({
        ...terms,
        saleNumber: `${ref}-s1`,
        bikeId: bike.id,
        firstDueDate: d('2001-01-04T00:00:00Z'),
        createdAt: d('2001-01-01T09:00:00Z'),
        handedOverAt: d('2001-01-03T09:00:00Z'),
      });
      const pay = async (kind: 'payment' | 'refund', method: 'cash' | 'mobile_money', amount: string, at: string) => {
        const entry = await f.ledger(kind === 'payment' ? 'bike_sale_payment' : 'bike_sale_refund', d(at), []);
        return f.o.SalePayment.create({
          saleId: sold.id,
          kind,
          amount,
          method,
          ledgerTransactionId: entry.id,
          receivedById: manager.id,
          createdAt: d(at),
        });
      };
      await pay('payment', 'cash', '100.00', '2001-01-01T10:00:00Z');
      await pay('refund', 'mobile_money', '20.00', '2001-01-02T10:00:00Z');

      // The first bike is still being ridden: it swapped yesterday.
      const rider = await f.user('rider');
      const card = await f.o.NfcCard.create({ token: `${ref}-st`, serialNumber: `${ref}-sc`, type: 'rider', userId: rider.id });
      const station = await f.station();
      await f.o.SwapTransaction.create({
        userId: rider.id,
        bikeId: bike.id,
        cardId: card.id,
        stationId: station.id,
        status: 'completed',
        completedAt: ago(DAY_MS),
      });

      // Handed over ten days ago, nothing paid since the deposit, and the bike has not swapped.
      const quiet = await f.o.Sale.create({
        ...terms,
        saleNumber: `${ref}-s2`,
        bikeId: quietBike.id,
        firstDueDate: ago(9 * DAY_MS),
        createdAt: ago(12 * DAY_MS),
        handedOverAt: ago(10 * DAY_MS),
      });

      const report = await s.sales.sales({ from: '2001-01-01T00:00:00Z', to: '2001-01-04T00:00:00Z' });

      expect(report.booked).toEqual({
        count: 1,
        value: 1000,
        listValue: 1100,
        discount: 100,
        discountRate: 0.0909,
        plans: { full: 0, instalment: 1 },
        frequencies: { daily: 1, weekly: 0, monthly: 0 },
      });
      expect(report).toMatchObject({ handedOver: 1, medianDaysToHandover: 2, paidOff: 0, cancelled: 0 });
      expect(report.collections).toMatchObject({ received: 100, refunded: 20, net: 80, payments: 1 });
      expect(report.collections.byMethod).toEqual([
        { method: 'cash', received: 100, refunded: 0, net: 100, payments: 1 },
        { method: 'mobile_money', received: 0, refunded: 20, net: -20, payments: 0 },
      ]);

      const flagged = report.live!.notRiding.sales.find((row) => row.saleId === quiet.id);
      expect(flagged).toMatchObject({ saleNumber: `${ref}-s2`, bikeId: quietBike.id, lastSwapAt: null, daysSinceSwap: null });
      expect(flagged!.overdueAmount).toBeGreaterThan(0);
      expect(flagged!.daysOverdue).toBeGreaterThanOrEqual(8);
      expect(report.live!.notRiding.sales.map((row) => row.saleId)).not.toContain(sold.id);
      expect(report.live!.portfolio.sales).toBeGreaterThanOrEqual(2);
    });
  });
});
