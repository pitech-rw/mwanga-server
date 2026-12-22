import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { ReconciliationModule } from '../reconciliation/reconciliation.module.js';
import { DashboardFinanceService } from './dashboard-finance.service.js';
import { DashboardOverviewService } from './dashboard-overview.service.js';
import { DashboardRidersService } from './dashboard-riders.service.js';
import { DashboardSalesService } from './dashboard-sales.service.js';
import { DashboardStationsService } from './dashboard-stations.service.js';
import { DashboardController } from './dashboard.controller.js';

@Module({
  imports: [AuthModule, ReconciliationModule],
  controllers: [DashboardController],
  providers: [
    DashboardOverviewService,
    DashboardRidersService,
    DashboardStationsService,
    DashboardFinanceService,
    DashboardSalesService,
  ],
})
export class DashboardModule {}
