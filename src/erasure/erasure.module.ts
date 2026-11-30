import { Module } from '@nestjs/common';
import { UploadsModule } from '../uploads/uploads.module.js';
import { ErasureAdminController } from './erasure-admin.controller.js';
import { ErasureRequestService } from './erasure-request.service.js';
import { UserErasureService } from './user-erasure.service.js';

@Module({
  imports: [UploadsModule],
  controllers: [ErasureAdminController],
  providers: [UserErasureService, ErasureRequestService],
  exports: [UserErasureService, ErasureRequestService],
})
export class ErasureModule {}