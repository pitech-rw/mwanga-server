import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { DEFAULT_ROLE_PERMISSIONS, PERMISSIONS } from '../auth/permission-catalog.js';
import { isUnrestrictedRead } from '../auth/read-scope.js';
import { PERMISSIONS_KEY } from '../auth/require-permissions.decorator.js';
import type { UserType } from '../prisma/types.js';
import { DashboardController } from './dashboard.controller.js';

const ROUTES = ['overview', 'riders', 'stations', 'finance', 'sales'] as const;
type Route = (typeof ROUTES)[number];

function requiredPermissions(route: Route): string[] {
  return Reflect.getMetadata(PERMISSIONS_KEY, DashboardController.prototype[route]) as string[];
}

/** What the guard and the controller decide for a user holding a default role's permissions. */
function allowed(role: string, route: Route): boolean {
  const permissions = new Set<string>(DEFAULT_ROLE_PERMISSIONS[role]);
  const adminBypass = permissions.has(PERMISSIONS.system.admin);
  if (!adminBypass && !requiredPermissions(route).every((name) => permissions.has(name))) {
    return false;
  }
  if (route === 'sales') {
    const user = { type: role as UserType, adminBypass } as AuthenticatedUser;
    return isUnrestrictedRead({ user, isAdminBypass: adminBypass });
  }
  return true;
}

describe('dashboard permission matrix (default roles)', () => {
  const matrix: Record<string, Route[]> = {
    admin: ['overview', 'riders', 'stations', 'finance', 'sales'],
    office_manager: ['overview', 'riders', 'stations', 'finance', 'sales'],
    office: ['overview', 'riders', 'stations', 'sales'],
    viewer: ['overview', 'riders', 'stations', 'sales'],
    sales_manager: ['sales'],
    swapper: [],
    agent: [],
    rider: [],
    // Owners hold sales:read for their own purchases, not the whole book.
    owner: [],
  };

  it('covers every default role', () => {
    expect(Object.keys(matrix).sort()).toEqual(Object.keys(DEFAULT_ROLE_PERMISSIONS).sort());
  });

  for (const [role, routes] of Object.entries(matrix)) {
    it(`${role}: ${routes.length ? routes.join(', ') : 'nothing'}`, () => {
      expect(ROUTES.filter((route) => allowed(role, route))).toEqual(routes);
    });
  }

  it('guards finance with the Revenue page permission, the rest with dashboard:read or sales:read', () => {
    expect(Object.fromEntries(ROUTES.map((route) => [route, requiredPermissions(route)]))).toEqual({
      overview: [PERMISSIONS.dashboard.read],
      riders: [PERMISSIONS.dashboard.read],
      stations: [PERMISSIONS.dashboard.read],
      finance: [PERMISSIONS.reconciliation.read],
      sales: [PERMISSIONS.sales.read],
    });
  });
});
