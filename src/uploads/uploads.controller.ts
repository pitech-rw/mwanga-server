import {
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { PERMISSIONS } from '../auth/permission-catalog.js';
import { RequirePermissions } from '../auth/require-permissions.decorator.js';
import { UploadsService } from './uploads.service.js';

const imageUploadInterceptor = FileInterceptor('file', {
  storage: memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const imageUploadBody = {
  schema: {
    type: 'object',
    required: ['file'] as string[],
    properties: {
      file: { type: 'string', format: 'binary' },
    },
  },
};

@ApiBearerAuth('JWT-auth')
@ApiTags('Uploads')
@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post('station-photo')
  @RequirePermissions(PERMISSIONS.stations.write)
  @UseInterceptors(imageUploadInterceptor)
  @ApiOperation({ summary: 'Upload a station photo' })
  @ApiConsumes('multipart/form-data')
  @ApiBody(imageUploadBody)
  @ApiCreatedResponse({ description: 'Public URL or API path to the stored image' })
  uploadStationPhoto(@UploadedFile() file: Express.Multer.File) {
    return this.uploadsService.saveStationPhoto(file);
  }

  @Post('incident-photo')
  @RequirePermissions(PERMISSIONS.incidents.write)
  @UseInterceptors(imageUploadInterceptor)
  @ApiOperation({ summary: 'Upload a battery incident photo' })
  @ApiConsumes('multipart/form-data')
  @ApiBody(imageUploadBody)
  @ApiCreatedResponse({ description: 'Public URL or API path to the stored image' })
  uploadIncidentPhoto(@UploadedFile() file: Express.Multer.File) {
    return this.uploadsService.saveIncidentPhoto(file);
  }

  @Post('profile-photo')
  @UseInterceptors(imageUploadInterceptor)
  @ApiOperation({ summary: 'Upload a profile photo (any signed-in user)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody(imageUploadBody)
  @ApiCreatedResponse({ description: 'Public URL or API path to the stored image' })
  uploadProfilePhoto(@UploadedFile() file: Express.Multer.File) {
    return this.uploadsService.saveProfilePhoto(file);
  }

  @Post('bike-photo')
  @RequirePermissions(PERMISSIONS.bikes.write)
  @UseInterceptors(imageUploadInterceptor)
  @ApiOperation({ summary: 'Upload a bike image' })
  @ApiConsumes('multipart/form-data')
  @ApiBody(imageUploadBody)
  @ApiCreatedResponse({ description: 'Public URL or API path to the stored image' })
  uploadBikePhoto(@UploadedFile() file: Express.Multer.File) {
    return this.uploadsService.saveBikePhoto(file);
  }

  @Post('violation-photo')
  @RequirePermissions(PERMISSIONS.violations.write)
  @UseInterceptors(imageUploadInterceptor)
  @ApiOperation({ summary: 'Upload a violation image' })
  @ApiConsumes('multipart/form-data')
  @ApiBody(imageUploadBody)
  @ApiCreatedResponse({ description: 'Public URL or API path to the stored image' })
  uploadViolationPhoto(@UploadedFile() file: Express.Multer.File) {
    return this.uploadsService.saveViolationPhoto(file);
  }
}