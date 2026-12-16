import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { SwapRevenueQueryDto } from './reconciliation-range.dto.js';

async function invalidFields(query: Record<string, unknown>): Promise<string[]> {
  const errors = await validate(plainToInstance(SwapRevenueQueryDto, query));
  return errors.map((error) => error.property);
}

describe('SwapRevenueQueryDto', () => {
  it('accepts a range, with or without an IANA time zone for the daily rows', async () => {
    expect(await invalidFields({ from: '2026-12-01T00:00:00.000Z', to: '2027-01-01T00:00:00.000Z' })).toEqual([]);
    expect(await invalidFields({ tz: 'Africa/Kigali' })).toEqual([]);
    expect(await invalidFields({ tz: 'UTC' })).toEqual([]);
  });

  it('rejects a time zone that does not exist', async () => {
    expect(await invalidFields({ tz: 'Mars/Olympus_Mons' })).toEqual(['tz']);
    expect(await invalidFields({ tz: "UTC'; --" })).toEqual(['tz']);
  });
});
