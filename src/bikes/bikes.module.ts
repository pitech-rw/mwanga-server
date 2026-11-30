import { Module } from '@nestjs/common';
import { UploadsModule } from '../uploads/uploads.module.js';
import { BikesController } from './bikes.controller.js';
import { BikesService } from './bikes.service.js';

@Module({
  imports: [UploadsModule],
  controllers: [BikesController],
  providers: [BikesService],
  exports: [BikesService],
})
export class BikesModule {}
