import { HttpException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import type { ReadScopeContext } from '../auth/read-scope.js';
import {
  assertMayManageAdminAccount,
  assertMayManageUserTypes,
  assertNotChangingOwnType,
} from './admin-account-guard.js';

const refusal = (fn: () => void) => {
  try {
    fn();
    return null;
  } catch (error) {
    const http = error as HttpException;
    return { status: http.getStatus(), code: (http.getResponse() as { code?: string }).code };
  }
};

const actor = (type: string, adminBypass: boolean): ReadScopeContext => ({
  user: { sub: 1, username: type, type, roleId: 1, stationId: null, adminBypass } as AuthenticatedUser,
  isAdminBypass: adminBypass,
});

describe('admin account guard', () => {
  it('refuses non-admin staff (office, office manager) any action on an admin account', () => {
    for (const ctx of [actor('office', false), actor('office_manager', false)]) {
      expect(refusal(() => assertMayManageAdminAccount(ctx, true))).toEqual({
        status: 403,
        code: 'users.adminAccountRequiresAdmin',
      });
    }
  });

  it('lets non-admin staff manage accounts that are not admins', () => {
    expect(refusal(() => assertMayManageAdminAccount(actor('office', false), false))).toBeNull();
  });

  it('lets a system admin manage admin accounts', () => {
    expect(refusal(() => assertMayManageAdminAccount(actor('admin', true), true))).toBeNull();
  });

  it('refuses an admin account when no acting user is known (sign-up)', () => {
    expect(refusal(() => assertMayManageAdminAccount(undefined, true))?.code).toBe(
      'users.adminAccountRequiresAdmin',
    );
    expect(refusal(() => assertMayManageAdminAccount(undefined, false))).toBeNull();
  });
});

describe('own account type', () => {
  const office = actor('office', false); // sub 1

  it('refuses changing your own type, admins included', () => {
    expect(refusal(() => assertNotChangingOwnType(office, 1, 'office', 'office_manager'))).toEqual({
      status: 403,
      code: 'users.cannotChangeOwnType',
    });
    expect(refusal(() => assertNotChangingOwnType(actor('admin', true), 1, 'admin', 'office'))?.code).toBe(
      'users.cannotChangeOwnType',
    );
  });

  it("allows other edits to yourself, re-sending your current type, and changing someone else's type", () => {
    expect(refusal(() => assertNotChangingOwnType(office, 1, 'office', undefined))).toBeNull();
    expect(refusal(() => assertNotChangingOwnType(office, 1, 'office', 'office'))).toBeNull();
    expect(refusal(() => assertNotChangingOwnType(office, 2, 'rider', 'owner'))).toBeNull();
  });
});

describe('sales manager user types', () => {
  const sales = actor('sales_manager', false);

  it('lets a sales manager create and edit buyer (owner) and rider accounts', () => {
    expect(refusal(() => assertMayManageUserTypes(sales, ['owner']))).toBeNull();
    expect(refusal(() => assertMayManageUserTypes(sales, ['rider', undefined]))).toBeNull();
  });

  it('refuses a sales manager any staff account, or turning a customer into staff', () => {
    for (const types of [['office_manager'], ['sales_manager'], ['admin'], ['owner', 'office'], ['swapper', undefined]]) {
      expect(refusal(() => assertMayManageUserTypes(sales, types))).toEqual({
        status: 403,
        code: 'users.customerAccountsOnly',
      });
    }
  });

  it('does not restrict other staff or admins', () => {
    expect(refusal(() => assertMayManageUserTypes(actor('office', false), ['office_manager']))).toBeNull();
    expect(refusal(() => assertMayManageUserTypes(actor('sales_manager', true), ['office']))).toBeNull();
  });
});
