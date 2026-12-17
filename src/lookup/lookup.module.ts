import { Module } from '@nestjs/common';
import { TransactionLookupController } from './transaction-lookup.controller.js';
import { TransactionLookupService } from './transaction-lookup.service.js';

@Module({
  controllers: [TransactionLookupController],
  providers: [TransactionLookupService],
})
export class LookupModule {}
