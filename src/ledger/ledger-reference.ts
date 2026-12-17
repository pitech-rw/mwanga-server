import { randomBytes } from 'node:crypto';

/** Crockford base32, as ULID uses it: no I, L, O or U. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const TIME_CHARS = 10;
const RANDOM_BYTES = 10;
const MAX_TIME = 2 ** 48 - 1;

export const LEDGER_REFERENCE_PREFIX = 'ltx_';
export const LEDGER_REFERENCE_PATTERN = /^ltx_[0-9A-HJKMNP-TV-Z]{26}$/;

/**
 * A ledger transaction's own reference: `ltx_` + ULID (48-bit ms timestamp, 80 random bits).
 * Opaque, so it says nothing about transaction volume; sorts by time; made without the database.
 * The migration that backfilled older rows builds the same shape in SQL.
 */
export function newLedgerReference(nowMs: number = Date.now(), random: Uint8Array = randomBytes(RANDOM_BYTES)): string {
  if (!Number.isInteger(nowMs) || nowMs < 0 || nowMs > MAX_TIME) {
    throw new RangeError(`Ledger reference time out of range: ${nowMs}`);
  }
  if (random.length !== RANDOM_BYTES) {
    throw new RangeError(`Ledger reference needs ${RANDOM_BYTES} random bytes`);
  }
  return `${LEDGER_REFERENCE_PREFIX}${encodeTime(nowMs)}${encodeRandom(random)}`;
}

function encodeTime(ms: number): string {
  let rest = ms;
  let out = '';
  for (let i = 0; i < TIME_CHARS; i++) {
    out = ALPHABET[rest % 32] + out;
    rest = Math.floor(rest / 32);
  }
  return out;
}

function encodeRandom(bytes: Uint8Array): string {
  let value = 0n;
  for (const byte of bytes) {
    value = (value << 8n) | BigInt(byte);
  }
  let out = '';
  for (let shift = BigInt(RANDOM_BYTES * 8 - 5); shift >= 0n; shift -= 5n) {
    out += ALPHABET[Number((value >> shift) & 31n)];
  }
  return out;
}
