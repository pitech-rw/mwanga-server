import { S3Client } from '@aws-sdk/client-s3';
import { Logger } from '@nestjs/common';

const logger = new Logger('ObjectStorage');

const STORAGE_SUFFIXES = [
  'STORAGE_BUCKET',
  'STORAGE_ID',
  'STORAGE_SECRET',
  'STORAGE_PUBLIC_BASE_URL',
] as const;

type StorageSuffix = (typeof STORAGE_SUFFIXES)[number];

function resolveStorageEnvName(suffix: StorageSuffix): string {
  const isProduction = process.env.NODE_ENV === 'production';
  return isProduction ? suffix : `STAGING_${suffix}`;
}

export function resolveStorageEnv(suffix: StorageSuffix): string | undefined {
  const value = process.env[resolveStorageEnvName(suffix)]?.trim();
  return value || undefined;
}

export function getStorageSettings() {
  return {
    bucketUrl: resolveStorageEnv('STORAGE_BUCKET'),
    accessKeyId: resolveStorageEnv('STORAGE_ID'),
    secretAccessKey: resolveStorageEnv('STORAGE_SECRET'),
    publicBaseUrl: resolveStorageEnv('STORAGE_PUBLIC_BASE_URL'),
  };
}

export function getStorageMode(): 'r2' | 'local' {
  const settings = getStorageSettings();
  if (
    settings.bucketUrl &&
    settings.accessKeyId &&
    settings.secretAccessKey &&
    settings.publicBaseUrl
  ) {
    return 'r2';
  }
  return 'local';
}

let storageModeLogged = false;

export function logStorageModeOnce(): void {
  if (storageModeLogged) {
    return;
  }
  storageModeLogged = true;
  logger.log(`object storage: ${getStorageMode()}`);
}

export function parseStorageBucketUrl(bucketUrl: string): { endpoint: string; bucket: string } {
  const url = new URL(bucketUrl);
  const segments = url.pathname.replace(/^\/+/, '').split('/').filter(Boolean);
  const bucket = segments[0];
  if (!bucket) {
    throw new Error('STORAGE_BUCKET URL must include bucket name as the first path segment');
  }
  const endpoint = `${url.protocol}//${url.host}`;
  return { endpoint, bucket };
}

let s3Client: S3Client | null = null;
let cachedBucket: string | null = null;

export function getObjectStorageS3Client(): { client: S3Client; bucket: string } | null {
  if (getStorageMode() !== 'r2') {
    return null;
  }
  const settings = getStorageSettings();
  const { endpoint, bucket } = parseStorageBucketUrl(settings.bucketUrl!);

  if (!s3Client || cachedBucket !== bucket) {
    s3Client = new S3Client({
      region: 'auto',
      endpoint,
      credentials: {
        accessKeyId: settings.accessKeyId!,
        secretAccessKey: settings.secretAccessKey!,
      },
    });
    cachedBucket = bucket;
  }

  return { client: s3Client, bucket };
}

export function getPublicBaseUrl(): string | undefined {
  return resolveStorageEnv('STORAGE_PUBLIC_BASE_URL')?.replace(/\/$/, '');
}

export function buildPublicObjectUrl(objectKey: string): string {
  const base = getPublicBaseUrl();
  if (!base) {
    throw new Error('STORAGE_PUBLIC_BASE_URL is not configured');
  }
  return `${base}/${objectKey}`;
}

export const MANAGED_OBJECT_PREFIXES = [
  'station-photos',
  'incident-photos',
  'profile-photos',
  'bike-photos',
  'violation-photos',
  'swap-verification-photos',
] as const;

export type ImageObjectPrefix = (typeof MANAGED_OBJECT_PREFIXES)[number];