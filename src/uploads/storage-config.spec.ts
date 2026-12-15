import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { assertStorageConfigured } from './storage-config.js';

const SUFFIXES = ['STORAGE_BUCKET', 'STORAGE_ID', 'STORAGE_SECRET', 'STORAGE_PUBLIC_BASE_URL'] as const;

const VALID = {
  STORAGE_BUCKET: 'https://acct.r2.cloudflarestorage.com/mwanga',
  STORAGE_ID: 'key-id',
  STORAGE_SECRET: 'secret',
  STORAGE_PUBLIC_BASE_URL: 'https://cdn.example.com',
};

/** Sets the R2 variables under the names the given NODE_ENV reads (STAGING_* outside production). */
function setStorage(values: Partial<typeof VALID>, nodeEnv: string) {
  vi.stubEnv('NODE_ENV', nodeEnv);
  const prefix = nodeEnv === 'production' ? '' : 'STAGING_';
  for (const [suffix, value] of Object.entries(values)) {
    vi.stubEnv(`${prefix}${suffix}`, value);
  }
}

describe('assertStorageConfigured', () => {
  beforeEach(() => {
    for (const suffix of SUFFIXES) {
      vi.stubEnv(suffix, '');
      vi.stubEnv(`STAGING_${suffix}`, '');
    }
    vi.stubEnv('ALLOW_LOCAL_UPLOADS', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('uses R2 when all four variables are set', () => {
    setStorage(VALID, 'production');
    expect(assertStorageConfigured()).toBe('r2');
  });

  it('reads the STAGING_* names outside production', () => {
    setStorage(VALID, 'development');
    expect(assertStorageConfigured()).toBe('r2');
  });

  it('allows local disk outside production when nothing is set', () => {
    setStorage({}, 'development');
    expect(assertStorageConfigured()).toBe('local');
  });

  it('refuses to start in production without R2', () => {
    setStorage({}, 'production');
    expect(() => assertStorageConfigured()).toThrow(/Object storage \(R2\) is not configured/);
  });

  it('allows local disk in production only with ALLOW_LOCAL_UPLOADS=true', () => {
    setStorage({}, 'production');
    vi.stubEnv('ALLOW_LOCAL_UPLOADS', 'true');
    expect(assertStorageConfigured()).toBe('local');
  });

  it('refuses a partial config in any environment, naming what is missing', () => {
    const { STORAGE_SECRET: _omit, ...partial } = VALID;

    setStorage(partial, 'production');
    expect(() => assertStorageConfigured()).toThrow('missing STORAGE_SECRET.');

    vi.unstubAllEnvs();
    for (const suffix of SUFFIXES) {
      vi.stubEnv(suffix, '');
    }
    setStorage(partial, 'development');
    expect(() => assertStorageConfigured()).toThrow('missing STAGING_STORAGE_SECRET.');
  });

  it('a partial config is an error even with ALLOW_LOCAL_UPLOADS=true', () => {
    setStorage({ STORAGE_ID: 'key-id' }, 'production');
    vi.stubEnv('ALLOW_LOCAL_UPLOADS', 'true');
    expect(() => assertStorageConfigured()).toThrow(/partly configured/);
  });

  it('treats whitespace-only values as unset', () => {
    setStorage({ ...VALID, STORAGE_SECRET: '   ' }, 'production');
    expect(() => assertStorageConfigured()).toThrow('missing STORAGE_SECRET.');
  });

  it('rejects malformed URLs at startup', () => {
    setStorage({ ...VALID, STORAGE_PUBLIC_BASE_URL: 'cdn.example.com' }, 'production');
    expect(() => assertStorageConfigured()).toThrow('STORAGE_PUBLIC_BASE_URL must be an absolute URL');

    setStorage({ ...VALID, STORAGE_BUCKET: 'https://acct.r2.cloudflarestorage.com/' }, 'production');
    expect(() => assertStorageConfigured()).toThrow(/bucket name/);
  });
});
