/**
 * Canonical permission strings for Mwanga API authorization.
 *
 * Convention: `{resource}:{action}`
 * - read:   GET collection + GET by id
 * - write:  POST + PATCH
 * - delete: DELETE
 * - operate: swap station workflow (assign + complete steps)
 * - override: manual battery assignment override (authorized ops only)
 * - admin: bypass all permission checks (system scope)
 */
export const PERMISSIONS = {
  system: {
    admin: 'system:admin',
  },
  users: {
    read: 'users:read',
    write: 'users:write',
    delete: 'users:delete',
  },
  roles: {
    read: 'roles:read',
    write: 'roles:write',
    delete: 'roles:delete',
  },
  // riders have been deprecated, but we keep the permissions for backwards compatibility
  riders: {
    read: 'riders:read',
    write: 'riders:write',
    delete: 'riders:delete',
  },
  owners: {
    read: 'owners:read',
    write: 'owners:write',
    delete: 'owners:delete',
  },
  agents: {
    read: 'agents:read',
    write: 'agents:write',
    delete: 'agents:delete',
  },
  bikes: {
    read: 'bikes:read',
    write: 'bikes:write',
    delete: 'bikes:delete',
  },
  cards: {
    read: 'cards:read',
    write: 'cards:write',
    delete: 'cards:delete',
  },
  batteries: {
    read: 'batteries:read',
    write: 'batteries:write',
    delete: 'batteries:delete',
  },
  stations: {
    read: 'stations:read',
    write: 'stations:write',
    delete: 'stations:delete',
  },
  warehouses: {
    read: 'warehouses:read',
    write: 'warehouses:write',
    delete: 'warehouses:delete',
  },
  wallets: {
    read: 'wallets:read',
    write: 'wallets:write',
    credit: 'wallets:credit',
    agentTopup: 'wallets:agent-topup',
    delete: 'wallets:delete',
  },
  companyAccounts: {
    read: 'company-accounts:read',
    write: 'company-accounts:write',
    credit: 'company-accounts:credit',
  },
  reconciliation: {
    read: 'reconciliation:read',
  },
  /**
   * Product performance dashboard: network-wide aggregates (swaps, riders, stations, packs). Its money
   * figures also need `reconciliation:read`, and its sales tab `sales:read` with an unrestricted read scope.
   */
  dashboard: {
    read: 'dashboard:read',
  },
  /** Agent top-up receipts of any agent (agents read their own through `wallets:agent-topup`). */
  receipts: {
    read: 'receipts:read',
  },
  swaps: {
    read: 'swaps:read',
    operate: 'swaps:operate',
    write: 'swaps:write',
    delete: 'swaps:delete',
    override: 'swaps:override',
  },
  violations: {
    read: 'violations:read',
    write: 'violations:write',
    delete: 'violations:delete',
  },
  incidents: {
    read: 'incidents:read',
    write: 'incidents:write',
    review: 'incidents:review',
  },
  inventory: {
    read: 'inventory:read',
    write: 'inventory:write',
    delete: 'inventory:delete',
  },
  sales: {
    read: 'sales:read',
    write: 'sales:write',
    handover: 'sales:handover',
    cancel: 'sales:cancel',
  },
} as const;

export type PermissionName =
  | (typeof PERMISSIONS.system)[keyof typeof PERMISSIONS.system]
  | (typeof PERMISSIONS.users)[keyof typeof PERMISSIONS.users]
  | (typeof PERMISSIONS.roles)[keyof typeof PERMISSIONS.roles]
  | (typeof PERMISSIONS.riders)[keyof typeof PERMISSIONS.riders]
  | (typeof PERMISSIONS.owners)[keyof typeof PERMISSIONS.owners]
  | (typeof PERMISSIONS.agents)[keyof typeof PERMISSIONS.agents]
  | (typeof PERMISSIONS.bikes)[keyof typeof PERMISSIONS.bikes]
  | (typeof PERMISSIONS.cards)[keyof typeof PERMISSIONS.cards]
  | (typeof PERMISSIONS.batteries)[keyof typeof PERMISSIONS.batteries]
  | (typeof PERMISSIONS.stations)[keyof typeof PERMISSIONS.stations]
  | (typeof PERMISSIONS.warehouses)[keyof typeof PERMISSIONS.warehouses]
  | (typeof PERMISSIONS.wallets)[keyof typeof PERMISSIONS.wallets]
  | (typeof PERMISSIONS.companyAccounts)[keyof typeof PERMISSIONS.companyAccounts]
  | (typeof PERMISSIONS.reconciliation)[keyof typeof PERMISSIONS.reconciliation]
  | (typeof PERMISSIONS.dashboard)[keyof typeof PERMISSIONS.dashboard]
  | (typeof PERMISSIONS.receipts)[keyof typeof PERMISSIONS.receipts]
  | (typeof PERMISSIONS.swaps)[keyof typeof PERMISSIONS.swaps]
  | (typeof PERMISSIONS.violations)[keyof typeof PERMISSIONS.violations]
  | (typeof PERMISSIONS.incidents)[keyof typeof PERMISSIONS.incidents]
  | (typeof PERMISSIONS.inventory)[keyof typeof PERMISSIONS.inventory]
  | (typeof PERMISSIONS.sales)[keyof typeof PERMISSIONS.sales];

const readPermissions = [
  PERMISSIONS.users.read,
  PERMISSIONS.roles.read,
  PERMISSIONS.riders.read,
  PERMISSIONS.owners.read,
  PERMISSIONS.agents.read,
  PERMISSIONS.bikes.read,
  PERMISSIONS.cards.read,
  PERMISSIONS.batteries.read,
  PERMISSIONS.stations.read,
  PERMISSIONS.warehouses.read,
  PERMISSIONS.wallets.read,
  PERMISSIONS.companyAccounts.read,
  PERMISSIONS.swaps.read,
  PERMISSIONS.violations.read,
  PERMISSIONS.incidents.read,
  PERMISSIONS.inventory.read,
  PERMISSIONS.sales.read,
  PERMISSIONS.dashboard.read,
] as const;

const crmWritePermissions = [
  PERMISSIONS.riders.write,
  PERMISSIONS.owners.write,
  PERMISSIONS.agents.write,
  PERMISSIONS.bikes.write,
  PERMISSIONS.cards.write,
  PERMISSIONS.batteries.write,
  PERMISSIONS.stations.write,
  PERMISSIONS.warehouses.write,
  PERMISSIONS.wallets.write,
  PERMISSIONS.violations.write,
  PERMISSIONS.inventory.write,
] as const;

/**
 * Default permission sets keyed by Role.name.
 * Applied on server startup and by `npm run seed:permissions`.
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<string, readonly PermissionName[]> = {
  /** Full platform access */
  admin: [PERMISSIONS.system.admin],

  /**
   * Back-office CRM + inventory; view swaps, no station workflow.
   * users:write lets office complete profiles while registering riders, owners and agents;
   * admin accounts stay admin-only (see users/admin-account-guard.ts).
   */
  office: [...readPermissions, ...crmWritePermissions, PERMISSIONS.users.write, PERMISSIONS.receipts.read],

  /** Office lead: user administration + destructive CRM actions */
  office_manager: [
    ...readPermissions,
    ...crmWritePermissions,
    PERMISSIONS.wallets.credit,
    PERMISSIONS.companyAccounts.write,
    PERMISSIONS.companyAccounts.credit,
    PERMISSIONS.reconciliation.read,
    PERMISSIONS.receipts.read,
    PERMISSIONS.users.read,
    PERMISSIONS.users.write,
    PERMISSIONS.roles.read,
    PERMISSIONS.riders.delete,
    PERMISSIONS.owners.delete,
    PERMISSIONS.agents.delete,
    PERMISSIONS.bikes.delete,
    PERMISSIONS.cards.delete,
    PERMISSIONS.batteries.delete,
    PERMISSIONS.stations.delete,
    PERMISSIONS.warehouses.delete,
    PERMISSIONS.wallets.delete,
    PERMISSIONS.swaps.write,
    PERMISSIONS.swaps.delete,
    PERMISSIONS.swaps.override,
    PERMISSIONS.violations.delete,
    PERMISSIONS.incidents.review,
    PERMISSIONS.inventory.delete,
    PERMISSIONS.sales.write,
    PERMISSIONS.sales.handover,
    PERMISSIONS.sales.cancel,
  ],

  /**
   * Records bike sales to owners, takes sale payments, and hands bikes over from warehouse stock.
   * users:write is limited to owner/rider accounts (users/admin-account-guard.ts) so a buyer who
   * rides can get a portal account.
   */
  sales_manager: [
    PERMISSIONS.sales.read,
    PERMISSIONS.sales.write,
    PERMISSIONS.sales.handover,
    PERMISSIONS.sales.cancel,
    PERMISSIONS.owners.read,
    PERMISSIONS.owners.write,
    PERMISSIONS.users.read,
    PERMISSIONS.users.write,
    PERMISSIONS.riders.read,
    PERMISSIONS.riders.write,
    PERMISSIONS.bikes.read,
    PERMISSIONS.batteries.read,
    PERMISSIONS.inventory.read,
    PERMISSIONS.warehouses.read,
    PERMISSIONS.wallets.read,
  ],

  /** Station swap executive app */
  swapper: [
    PERMISSIONS.swaps.read,
    PERMISSIONS.swaps.operate,
    PERMISSIONS.riders.read,
    PERMISSIONS.bikes.read,
    PERMISSIONS.cards.read,
    PERMISSIONS.batteries.read,
    PERMISSIONS.stations.read,
    PERMISSIONS.wallets.read,
    PERMISSIONS.violations.read,
    PERMISSIONS.violations.write,
    PERMISSIONS.incidents.read,
    PERMISSIONS.incidents.write,
  ],

  /** Field agent: own float wallet, top-ups into rider or owner wallets */
  agent: [
    PERMISSIONS.agents.read,
    PERMISSIONS.riders.read,
    PERMISSIONS.riders.write,
    PERMISSIONS.owners.read,
    PERMISSIONS.owners.write,
    PERMISSIONS.bikes.read,
    PERMISSIONS.cards.read,
    PERMISSIONS.cards.write,
    PERMISSIONS.batteries.read,
    PERMISSIONS.stations.read,
    PERMISSIONS.wallets.read,
    PERMISSIONS.wallets.agentTopup,
    PERMISSIONS.violations.read,
    PERMISSIONS.violations.write,
  ],

  /**
   * End-user with User.type=rider (e.g. rider mobile app).
   * List/detail responses are scoped to their own user id in services (see read-scope.ts).
   */
  rider: [
    PERMISSIONS.swaps.read,
    PERMISSIONS.wallets.read,
    PERMISSIONS.stations.read,
  ],

  /** Fleet proprietor portal: fleet wallet, bikes, fleet riders, own purchases (scoped in services). */
  owner: [
    PERMISSIONS.owners.read,
    PERMISSIONS.bikes.read,
    PERMISSIONS.wallets.read,
    PERMISSIONS.riders.read,
    PERMISSIONS.sales.read,
  ],

  /** Read-only dashboard / audit */
  viewer: readPermissions,
};

export const ALL_KNOWN_PERMISSIONS: PermissionName[] = Object.values(PERMISSIONS).flatMap(
  (group) => Object.values(group),
) as PermissionName[];

export type PermissionCatalogEntry = {
  name: PermissionName;
  group: string;
};

export function buildPermissionCatalog(): PermissionCatalogEntry[] {
  return ALL_KNOWN_PERMISSIONS.map((name) => {
    const colon = name.indexOf(':');
    return {
      name,
      group: colon >= 0 ? name.slice(0, colon) : name,
    };
  });
}

/** User.type values — must match Role.name for default roles */
export type UserTypeName = keyof typeof DEFAULT_ROLE_PERMISSIONS;

export const USER_TYPE_NAMES = Object.keys(
  DEFAULT_ROLE_PERMISSIONS,
) as UserTypeName[];
