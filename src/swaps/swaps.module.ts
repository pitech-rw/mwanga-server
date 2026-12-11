import { Module } from '@nestjs/common';
import { UploadsModule } from '../uploads/uploads.module.js';
import { AssignmentService } from './assignment.service.js';
import { SwapStartService } from './swap-start.service.js';
import { SwapsController } from './swaps.controller.js';
import { SwapsService } from './swaps.service.js';

@Module({
  imports: [UploadsModule],
  controllers: [SwapsController],
  providers: [SwapsService, AssignmentService, SwapStartService],
  exports: [SwapsService, AssignmentService, SwapStartService],
})
export class SwapsModule {}
