import { Global, Module } from '@nestjs/common';
import { LedgerService } from './ledger.service.js';
import { SystemLedgerAccountsSeed } from './system-accounts.js';

@Global()
@Module({
  providers: [LedgerService, SystemLedgerAccountsSeed],
  exports: [LedgerService],
})
export class LedgerModule {}
