import { Module } from '@nestjs/common';
import { ReconciliationController } from './reconciliation.controller.js';
import { ReconciliationService } from './reconciliation.service.js';

@Module({
  controllers: [ReconciliationController],
  providers: [ReconciliationService],
  // The dashboard's finance figures reuse these reports, so they always match the Revenue page.
  exports: [ReconciliationService],
})
export class ReconciliationModule {}
