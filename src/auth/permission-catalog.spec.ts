import { describe, expect, it } from 'vitest';
import { DEFAULT_ROLE_PERMISSIONS, PERMISSIONS } from './permission-catalog.js';

describe('receipts:read default grants', () => {
  it('goes to office and office_manager only (admin has system:admin)', () => {
    const holders = Object.entries(DEFAULT_ROLE_PERMISSIONS)
      .filter(([, permissions]) => permissions.includes(PERMISSIONS.receipts.read))
      .map(([role]) => role)
      .sort();
    expect(holders).toEqual(['office', 'office_manager']);
  });
});

describe('dashboard:read default grants', () => {
  it('goes to the back-office reading roles (admin has system:admin)', () => {
    const holders = Object.entries(DEFAULT_ROLE_PERMISSIONS)
      .filter(([, permissions]) => permissions.includes(PERMISSIONS.dashboard.read))
      .map(([role]) => role)
      .sort();
    expect(holders).toEqual(['office', 'office_manager', 'viewer']);
  });
});
