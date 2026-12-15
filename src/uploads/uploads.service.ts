import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DeleteObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { apiBadRequest } from '../errors/api-error.js';
import { UploadsCodes } from '../errors/codes.js';
import {
  assertStorageConfigured,
  buildPublicObjectUrl,
  getObjectStorageS3Client,
  getPublicBaseUrl,
  getStorageMode,
  logStorageModeOnce,
  type ImageObjectPrefix,
  MANAGED_OBJECT_PREFIXES,
} from './storage-config.js';

const MAX_BYTES = 5 * 1024 * 1024;

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

@Injectable()
export class UploadsService implements OnModuleInit {
  private readonly logger = new Logger(UploadsService.name);

  onModuleInit(): void {
    // Throws on a missing or partial R2 config, which aborts startup instead of degrading to local disk.
    assertStorageConfigured();
    logStorageModeOnce();
  }

  async saveStationPhoto(file: Express.Multer.File): Promise<{ path: string }> {
    return this.saveImage(file, 'station-photos');
  }

  async saveIncidentPhoto(file: Express.Multer.File): Promise<{ path: string }> {
    return this.saveImage(file, 'incident-photos');
  }

  async saveProfilePhoto(file: Express.Multer.File): Promise<{ path: string }> {
    return this.saveImage(file, 'profile-photos');
  }

  async saveBikePhoto(file: Express.Multer.File): Promise<{ path: string }> {
    return this.saveImage(file, 'bike-photos');
  }

  async saveViolationPhoto(file: Express.Multer.File): Promise<{ path: string }> {
    return this.saveImage(file, 'violation-photos');
  }

  async saveSwapVerificationPhoto(file: Express.Multer.File): Promise<{ path: string }> {
    return this.saveImage(file, 'swap-verification-photos');
  }

  async saveImage(file: Express.Multer.File, prefix: ImageObjectPrefix): Promise<{ path: string }> {
    const { buffer, mime, safeExt } = this.validateImageFile(file);
    const filename = `${randomUUID()}${safeExt === '.jpeg' ? '.jpg' : safeExt}`;
    const objectKey = `${prefix}/${filename}`;

    if (getStorageMode() === 'r2') {
      const s3 = getObjectStorageS3Client();
      if (!s3) {
        throw new Error('R2 client unavailable');
      }
      await s3.client.send(
        new PutObjectCommand({
          Bucket: s3.bucket,
          Key: objectKey,
          Body: buffer,
          ContentType: mime,
        }),
      );
      return { path: buildPublicObjectUrl(objectKey) };
    }

    const dir = join('uploads', prefix);
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, filename), buffer);
    return { path: `/uploads/${prefix}/${filename}` };
  }

  async deleteStoredImageUrl(url: string | null | undefined): Promise<void> {
    if (!url?.trim()) {
      return;
    }

    const trimmed = url.trim();
    if (!this.isManagedUrl(trimmed)) {
      return;
    }

    try {
      if (getStorageMode() === 'r2') {
        const key = this.urlToObjectKey(trimmed);
        if (!key) {
          return;
        }
        const s3 = getObjectStorageS3Client();
        if (!s3) {
          return;
        }
        await s3.client.send(
          new DeleteObjectCommand({
            Bucket: s3.bucket,
            Key: key,
          }),
        );
        return;
      }

      const relative = this.urlToLocalRelativePath(trimmed);
      if (!relative) {
        return;
      }
      await unlink(join(process.cwd(), relative));
    } catch (error) {
      this.logger.warn(
        `Failed to delete stored image (${trimmed}): ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  deleteStoredImageUrlBestEffort(url: string | null | undefined): void {
    void this.deleteStoredImageUrl(url);
  }

  replaceStoredImageUrl(oldUrl: string | null | undefined, newUrl: string | null | undefined): void {
    if (!oldUrl?.trim() || oldUrl.trim() === newUrl?.trim()) {
      return;
    }
    this.deleteStoredImageUrlBestEffort(oldUrl);
  }

  private validateImageFile(file: Express.Multer.File): {
    buffer: Buffer;
    mime: string;
    safeExt: string;
  } {
    if (!file?.buffer?.length) {
      apiBadRequest(UploadsCodes.photoRequired);
    }

    if (file.size > MAX_BYTES) {
      apiBadRequest(UploadsCodes.photoTooLarge);
    }

    const mime = file.mimetype;
    if (!ALLOWED_MIME.has(mime)) {
      apiBadRequest(UploadsCodes.photoInvalidType);
    }

    const ext = extname(file.originalname).toLowerCase() || EXT_BY_MIME[mime] || '.jpg';
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext)
      ? ext
      : (EXT_BY_MIME[mime] ?? '.jpg');

    return { buffer: file.buffer, mime, safeExt };
  }

  isManagedUrl(url: string): boolean {
    const trimmed = url.trim();
    const publicBase = getPublicBaseUrl();
    if (getStorageMode() === 'r2' && publicBase && trimmed.startsWith(`${publicBase}/`)) {
      return this.isManagedObjectKey(trimmed.slice(publicBase.length + 1));
    }

    const relative = this.urlToLocalRelativePath(trimmed);
    if (!relative) {
      return false;
    }
    return this.isManagedObjectKey(relative.replace(/^uploads\//, ''));
  }

  private isManagedObjectKey(key: string): boolean {
    const prefix = key.split('/')[0];
    return (MANAGED_OBJECT_PREFIXES as readonly string[]).includes(prefix);
  }

  private urlToObjectKey(url: string): string | null {
    const publicBase = getPublicBaseUrl();
    if (!publicBase || !url.startsWith(`${publicBase}/`)) {
      return null;
    }
    const key = url.slice(publicBase.length + 1);
    return this.isManagedObjectKey(key) ? key : null;
  }

  private urlToLocalRelativePath(url: string): string | null {
    let path = url;
    try {
      if (url.includes('://')) {
        path = new URL(url).pathname;
      }
    } catch {
      return null;
    }

    if (!path.startsWith('/uploads/')) {
      return null;
    }

    const relative = path.replace(/^\//, '');
    const key = relative.replace(/^uploads\//, '');
    return this.isManagedObjectKey(key) ? relative : null;
  }
}