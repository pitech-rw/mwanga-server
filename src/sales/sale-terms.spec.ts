import { HttpException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { handoverRequiredCents, normalizeSaleTerms, type SaleTermsInput } from './sale-terms.js';

const code = (fn: () => unknown) => {
  try {
    fn();
    return null;
  } catch (error) {
    return ((error as HttpException).getResponse() as { code?: string }).code;
  }
};

const lease: SaleTermsInput = {
  paymentPlan: 'instalment',
  listPrice: 1500,
  discountAmount: 100,
  depositAmount: 200,
  instalmentAmount: 50,
  instalmentFrequency: 'weekly',
  instalmentCount: 24,
  firstDueDate: new Date('2027-01-04T00:00:00Z'),
};

describe('normalizeSaleTerms', () => {
  it('full plan: deposit is the whole net total and no instalments', () => {
    expect(normalizeSaleTerms({ paymentPlan: 'full', listPrice: 1200.5, discountAmount: 0.5 })).toEqual({
      paymentPlan: 'full',
      listPrice: '1200.50',
      discountAmount: '0.50',
      totalPrice: '1200.00',
      depositAmount: '1200.00',
      instalmentAmount: null,
      instalmentFrequency: null,
      instalmentCount: null,
      firstDueDate: null,
    });
  });

  it('full plan refuses instalment fields and a deposit other than the total', () => {
    expect(code(() => normalizeSaleTerms({ paymentPlan: 'full', listPrice: 100, instalmentCount: 3 }))).toBe(
      'sales.instalmentTermsNotAllowed',
    );
    expect(code(() => normalizeSaleTerms({ paymentPlan: 'full', listPrice: 100, depositAmount: 50 }))).toBe(
      'sales.depositOutOfRange',
    );
  });

  it('instalment plan: accepts instalments covering the financed balance with a smaller last one', () => {
    // financed = 1400 - 200 = 1200 = 24 × 50
    expect(normalizeSaleTerms(lease)).toMatchObject({ totalPrice: '1400.00', depositAmount: '200.00', instalmentAmount: '50.00' });
    // 1190 financed: 23 × 50 + 40
    expect(normalizeSaleTerms({ ...lease, depositAmount: 210 }).instalmentCount).toBe(24);
  });

  it('instalment plan: refuses missing terms, deposit ≥ total, and schedules that under- or over-shoot', () => {
    expect(code(() => normalizeSaleTerms({ ...lease, firstDueDate: null }))).toBe('sales.instalmentTermsRequired');
    expect(code(() => normalizeSaleTerms({ ...lease, depositAmount: 1400 }))).toBe('sales.depositOutOfRange');
    expect(code(() => normalizeSaleTerms({ ...lease, instalmentCount: 23 }))).toBe('sales.instalmentsDoNotCoverBalance');
    // 25 × 50 would leave the last instalment at zero.
    expect(code(() => normalizeSaleTerms({ ...lease, instalmentCount: 25 }))).toBe('sales.instalmentsDoNotCoverBalance');
  });

  it('accepts a zero deposit (pure lease-to-own)', () => {
    expect(normalizeSaleTerms({ ...lease, depositAmount: 0, instalmentCount: 28 }).depositAmount).toBe('0.00');
  });

  it('refuses a non-positive total and sub-cent amounts', () => {
    expect(code(() => normalizeSaleTerms({ paymentPlan: 'full', listPrice: 100, discountAmount: 100 }))).toBe(
      'sales.totalNotPositive',
    );
    expect(code(() => normalizeSaleTerms({ paymentPlan: 'full', listPrice: 100.001 }))).toBe('sales.amountPrecision');
  });
});

describe('handoverRequiredCents', () => {
  it('needs the total on a full plan and the deposit on an instalment plan', () => {
    expect(handoverRequiredCents({ paymentPlan: 'full', totalPrice: '900.00', depositAmount: '900.00' })).toBe(90000);
    expect(handoverRequiredCents({ paymentPlan: 'instalment', totalPrice: '900.00', depositAmount: '150.00' })).toBe(15000);
  });
});
