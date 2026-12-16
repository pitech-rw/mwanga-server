/**
 * Dev-only: remove rows created by vitest integration suites and warehouse seed (WH-001).
 * Keeps a small allowlist of manual dev users (admin, khaleb, …).
 */
import '../src/load-env.js';
import { db } from '../src/prisma/db.js';
import { requireDevMode } from './require-dev-mode.js';

const KEEP_USERNAMES = new Set([
  'admin',
  'khaleb',
  'rachid',
  'madrid',
  'mane',
  'notd',
  'rura',
  'elephante',
]);

const INTEGRATION_ASSET = /^(t|r|a)\d{13}-/;

function isTestUsername(username: string): boolean {
  if (KEEP_USERNAMES.has(username)) {
    return false;
  }
  return (
    INTEGRATION_ASSET.test(username) ||
    /^agent-test-\d+$/.test(username) ||
    username.startsWith('erase_test_') ||
    username.startsWith('erased_user_')
  );
}

function isTestAssetLabel(value: string | null): boolean {
  if (value == null) {
    return false;
  }
  return INTEGRATION_ASSET.test(value) || value.includes('swapfx');
}

async function main(): Promise<void> {
  requireDevMode('purge-integration-test-data');
  await db.connect({ url: process.env['DATABASE_URL']! });

  const counts = await db.transaction(async (tx) => {
    const stations = (await tx.orm.public.Station.all()).filter(
      (s) => isTestAssetLabel(s.code) || isTestAssetLabel(s.name),
    );
    const stationIds = new Set(stations.map((s) => s.id));

    const bikes = (await tx.orm.public.Bike.all()).filter(
      (b) => isTestAssetLabel(b.serialNumber) || isTestAssetLabel(b.plateNumber),
    );
    const bikeIds = new Set(bikes.map((b) => b.id));

    const batteries = (await tx.orm.public.Battery.all()).filter(
      (b) =>
        isTestAssetLabel(b.serialNumber) ||
        (b.stationId != null && stationIds.has(b.stationId)),
    );
    const batteryIds = new Set(batteries.map((b) => b.id));

    const testUsers = (await tx.orm.public.User.all()).filter((u) => isTestUsername(u.username));
    const testUserIds = new Set(testUsers.map((u) => u.id));

    const swaps = (await tx.orm.public.SwapTransaction.all()).filter(
      (s) =>
        testUserIds.has(s.userId) ||
        bikeIds.has(s.bikeId) ||
        stationIds.has(s.stationId),
    );
    const swapIds = new Set(swaps.map((s) => s.id));

    let removed = {
      inventoryMovements: 0,
      inventoryItems: 0,
      warehouses: 0,
      batteryReadings: 0,
      swaps: 0,
      ledgerLines: 0,
      ledgerTransactions: 0,
      topUpReceipts: 0,
      erasureRequests: 0,
      nfcCards: 0,
      batteries: 0,
      bikes: 0,
      wallets: 0,
      agents: 0,
      owners: 0,
      stations: 0,
      users: 0,
      companyAccounts: 0,
      violations: 0,
      incidents: 0,
      incidentMessages: 0,
    };

    for (const row of await tx.orm.public.InventoryMovement.all()) {
      await tx.orm.public.InventoryMovement.where({ id: row.id }).delete();
      removed.inventoryMovements++;
    }
    for (const item of await tx.orm.public.InventoryItem.all()) {
      await tx.orm.public.InventoryItem.where({ id: item.id }).delete();
      removed.inventoryItems++;
    }
    for (const wh of await tx.orm.public.Warehouse.all()) {
      await tx.orm.public.Warehouse.where({ id: wh.id }).delete();
      removed.warehouses++;
    }

    for (const swap of swaps) {
      for (const ledgerTx of await tx.orm.public.LedgerTransaction.where({
        swapTransactionId: swap.id,
      }).all()) {
        const receipt = await tx.orm.public.AgentTopUpReceipt.where({
          ledgerTransactionId: ledgerTx.id,
        }).first();
        if (receipt) {
          await tx.orm.public.AgentTopUpReceipt.where({ id: receipt.id }).delete();
          removed.topUpReceipts++;
        }
        for (const line of await tx.orm.public.LedgerLine.where({ transactionId: ledgerTx.id }).all()) {
          await tx.orm.public.LedgerLine.where({ id: line.id }).delete();
          removed.ledgerLines++;
        }
        await tx.orm.public.LedgerTransaction.where({ id: ledgerTx.id }).delete();
        removed.ledgerTransactions++;
      }
      for (const reading of await tx.orm.public.BatteryReading.where({
        swapTransactionId: swap.id,
      }).all()) {
        await tx.orm.public.BatteryReading.where({ id: reading.id }).delete();
        removed.batteryReadings++;
      }
      for (const log of await tx.orm.public.AuditLog.where({ swapTransactionId: swap.id }).all()) {
        await tx.orm.public.AuditLog.where({ id: log.id }).delete();
      }
      for (const incident of await tx.orm.public.Incident.where({ swapTransactionId: swap.id }).all()) {
        for (const msg of await tx.orm.public.IncidentMessage.where({ incidentId: incident.id }).all()) {
          await tx.orm.public.IncidentMessage.where({ id: msg.id }).delete();
          removed.incidentMessages++;
        }
        await tx.orm.public.Incident.where({ id: incident.id }).delete();
        removed.incidents++;
      }
      await tx.orm.public.SwapTransaction.where({ id: swap.id }).delete();
      removed.swaps++;
    }

    const testCompany = (await tx.orm.public.CompanyAccount.all()).filter((c) =>
      isTestAssetLabel(c.accountNumber),
    );

    for (const userId of testUserIds) {
      for (const req of await tx.orm.public.ErasureRequest.where({ userId }).all()) {
        await tx.orm.public.ErasureRequest.where({ id: req.id }).delete();
        removed.erasureRequests++;
      }
      for (const req of await tx.orm.public.ErasureRequest.where({ approvedById: userId }).all()) {
        await tx.orm.public.ErasureRequest.where({ id: req.id }).delete();
        removed.erasureRequests++;
      }
    }

    for (const card of await tx.orm.public.NfcCard.all()) {
      const ownedByTest = card.userId != null && testUserIds.has(card.userId);
      if (
        ownedByTest ||
        isTestAssetLabel(card.token) ||
        isTestAssetLabel(card.serialNumber)
      ) {
        await tx.orm.public.NfcCard.where({ id: card.id }).delete();
        removed.nfcCards++;
      }
    }

    const walletIds = new Set<number>();
    for (const userId of testUserIds) {
      const w = await tx.orm.public.Wallet.where({ userId }).first();
      if (w) {
        walletIds.add(w.id);
      }
    }
    for (const agent of await tx.orm.public.Agent.all()) {
      if (agent.userId != null && testUserIds.has(agent.userId)) {
        const w = await tx.orm.public.Wallet.where({ agentId: agent.id }).first();
        if (w) {
          walletIds.add(w.id);
        }
      }
    }
    for (const owner of await tx.orm.public.Owner.all()) {
      if (isTestAssetLabel(owner.name)) {
        const w = await tx.orm.public.Wallet.where({ ownerId: owner.id }).first();
        if (w) {
          walletIds.add(w.id);
        }
      }
    }
    for (const userId of testUserIds) {
      const portalOwner = await tx.orm.public.Owner.where({ userId }).first();
      if (portalOwner) {
        const w = await tx.orm.public.Wallet.where({ ownerId: portalOwner.id }).first();
        if (w) {
          walletIds.add(w.id);
        }
      }
    }

    for (const userId of testUserIds) {
      for (const receipt of await tx.orm.public.AgentTopUpReceipt.where({ riderUserId: userId }).all()) {
        await tx.orm.public.AgentTopUpReceipt.where({ id: receipt.id }).delete();
        removed.topUpReceipts++;
      }
      for (const receipt of await tx.orm.public.AgentTopUpReceipt.where({ actorUserId: userId }).all()) {
        await tx.orm.public.AgentTopUpReceipt.where({ id: receipt.id }).delete();
        removed.topUpReceipts++;
      }
    }
    for (const walletId of walletIds) {
      for (const receipt of await tx.orm.public.AgentTopUpReceipt.where({ walletId }).all()) {
        await tx.orm.public.AgentTopUpReceipt.where({ id: receipt.id }).delete();
        removed.topUpReceipts++;
      }
    }

    const purgeLedgerTransaction = async (transactionId: number): Promise<void> => {
      const receipt = await tx.orm.public.AgentTopUpReceipt.where({
        ledgerTransactionId: transactionId,
      }).first();
      if (receipt) {
        await tx.orm.public.AgentTopUpReceipt.where({ id: receipt.id }).delete();
        removed.topUpReceipts++;
      }
      for (const line of await tx.orm.public.LedgerLine.where({ transactionId }).all()) {
        await tx.orm.public.LedgerLine.where({ id: line.id }).delete();
        removed.ledgerLines++;
      }
      await tx.orm.public.LedgerTransaction.where({ id: transactionId }).delete();
      removed.ledgerTransactions++;
    };

    const ledgerTxIds = new Set<number>();
    for (const walletId of walletIds) {
      for (const line of await tx.orm.public.LedgerLine.where({ walletId }).all()) {
        ledgerTxIds.add(line.transactionId);
      }
      for (const ledgerTx of await tx.orm.public.LedgerTransaction.where({ walletId }).all()) {
        ledgerTxIds.add(ledgerTx.id);
      }
    }
    for (const userId of testUserIds) {
      for (const ledgerTx of await tx.orm.public.LedgerTransaction.where({ actorUserId: userId }).all()) {
        ledgerTxIds.add(ledgerTx.id);
      }
    }
    for (const company of testCompany) {
      for (const line of await tx.orm.public.LedgerLine.where({ companyAccountId: company.id }).all()) {
        ledgerTxIds.add(line.transactionId);
      }
    }

    for (const transactionId of ledgerTxIds) {
      await purgeLedgerTransaction(transactionId);
    }

    for (const id of batteryIds) {
      for (const bike of await tx.orm.public.Bike.where({ currentBatteryId: id }).all()) {
        await tx.orm.public.Bike.where({ id: bike.id }).update({ currentBatteryId: null });
      }
      await tx.orm.public.Battery.where({ id }).delete();
      removed.batteries++;
    }

    for (const id of bikeIds) {
      await tx.orm.public.Bike.where({ id }).delete();
      removed.bikes++;
    }

    for (const walletId of walletIds) {
      await tx.orm.public.Wallet.where({ id: walletId }).delete();
      removed.wallets++;
    }

    for (const agent of await tx.orm.public.Agent.all()) {
      if (agent.userId != null && testUserIds.has(agent.userId)) {
        await tx.orm.public.Agent.where({ id: agent.id }).delete();
        removed.agents++;
      }
    }

    const testOwners = (await tx.orm.public.Owner.all()).filter((o) => isTestAssetLabel(o.name));
    for (const owner of testOwners) {
      for (const rider of await tx.orm.public.User.where({ ownerId: owner.id }).all()) {
        if (testUserIds.has(rider.id)) {
          await tx.orm.public.User.where({ id: rider.id }).update({ ownerId: null });
        }
      }
      await tx.orm.public.Owner.where({ id: owner.id }).delete();
      removed.owners++;
    }

    for (const station of stations) {
      for (const v of await tx.orm.public.Violation.where({ stationId: station.id }).all()) {
        await tx.orm.public.Violation.where({ id: v.id }).delete();
        removed.violations++;
      }
      for (const incident of await tx.orm.public.Incident.where({ stationId: station.id }).all()) {
        for (const msg of await tx.orm.public.IncidentMessage.where({ incidentId: incident.id }).all()) {
          await tx.orm.public.IncidentMessage.where({ id: msg.id }).delete();
          removed.incidentMessages++;
        }
        await tx.orm.public.Incident.where({ id: incident.id }).delete();
        removed.incidents++;
      }
      await tx.orm.public.User.where({ stationId: station.id }).update({ stationId: null });
      await tx.orm.public.Station.where({ id: station.id }).delete();
      removed.stations++;
    }

    for (const userId of testUserIds) {
      const portalOwner = await tx.orm.public.Owner.where({ userId }).first();
      if (portalOwner) {
        await tx.orm.public.Owner.where({ id: portalOwner.id }).delete();
        removed.owners++;
      }
    }

    for (const user of testUsers) {
      await tx.orm.public.User.where({ id: user.id }).delete();
      removed.users++;
    }

    for (const company of testCompany) {
      await tx.orm.public.CompanyAccount.where({ id: company.id }).delete();
      removed.companyAccounts++;
    }

    return removed;
  });

  console.log('Purge complete:', counts);
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });