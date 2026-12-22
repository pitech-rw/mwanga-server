import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { JwtAuthGuard } from './auth/jwt-auth.guard.js';
import { PermissionsGuard } from './auth/permissions.guard.js';
import { BatteriesModule } from './batteries/batteries.module.js';
import { BikesModule } from './bikes/bikes.module.js';
import { OwnersModule } from './owners/owners.module.js';
import { AgentsModule } from './agents/agents.module.js';
import { CardsModule } from './cards/cards.module.js';
import { PrismaModule } from './prisma.module.js';
import { RolesModule } from './roles/roles.module.js';
import { StationsModule } from './stations/stations.module.js';
import { SwapsModule } from './swaps/swaps.module.js';
import { UsersModule } from './users/users.module.js';
import { ViolationsModule } from './violations/violations.module.js';
import { IncidentsModule } from './incidents/incidents.module.js';
import { UploadsModule } from './uploads/uploads.module.js';
import { WalletsModule } from './wallets/wallets.module.js';
import { LedgerModule } from './ledger/ledger.module.js';
import { CompanyAccountsModule } from './company-accounts/company-accounts.module.js';
import { InventoryModule } from './inventory/inventory.module.js';
import { WarehousesModule } from './warehouses/warehouses.module.js';
import { ErasureModule } from './erasure/erasure.module.js';
import { ReconciliationModule } from './reconciliation/reconciliation.module.js';
import { SalesModule } from './sales/sales.module.js';
import { LookupModule } from './lookup/lookup.module.js';
import { DashboardModule } from './dashboard/dashboard.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // `src/load-env.ts` already loaded `.env.<NODE_ENV>` and `.env` into process.env.
      ignoreEnvFile: true,
    }),
    PrismaModule,
    LedgerModule,
    AuthModule,
    UsersModule,
    RolesModule,
    CardsModule,
    BikesModule,
    OwnersModule,
    AgentsModule,
    StationsModule,
    BatteriesModule,
    InventoryModule,
    WarehousesModule,
    WalletsModule,
    CompanyAccountsModule,
    SwapsModule,
    ViolationsModule,
    IncidentsModule,
    UploadsModule,
    ErasureModule,
    ReconciliationModule,
    SalesModule,
    LookupModule,
    DashboardModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    PermissionsGuard,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
  ],
})
export class AppModule {}
