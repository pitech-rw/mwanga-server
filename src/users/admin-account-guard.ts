import { HttpStatus } from '@nestjs/common';
import type { ReadScopeContext } from '../auth/read-scope.js';
import { apiError } from '../errors/api-error.js';
import { UsersCodes } from '../errors/codes.js';

/**
 * Only system admins may create admin accounts, promote anyone to admin, or edit or deactivate an existing admin.
 * Without this, users:write (held by office and office_manager) would let staff reset an admin's password or
 * promote themselves.
 *
 * @param ctx the acting user; undefined only for self sign-up, which never creates admins.
 * @param touchesAdmin whether the action creates, targets or produces an admin account.
 */
export function assertMayManageAdminAccount(ctx: ReadScopeContext | undefined, touchesAdmin: boolean): void {
  if (touchesAdmin && !ctx?.isAdminBypass) {
    apiError(UsersCodes.adminAccountRequiresAdmin, { status: HttpStatus.FORBIDDEN });
  }
}

/** Account types a sales manager may create or edit: buyers and their riders, never staff. */
const SALES_MANAGER_MANAGEABLE_TYPES = new Set(['owner', 'rider']);

/**
 * users:write is granted to sales managers only so they can open the portal account of a buyer
 * (an owner who may also ride). Without this, they could create or promote staff accounts.
 *
 * @param types every account type the action touches (current and requested).
 */
export function assertMayManageUserTypes(
  ctx: ReadScopeContext | undefined,
  types: readonly (string | undefined)[],
): void {
  if (!ctx || ctx.isAdminBypass || ctx.user.type !== 'sales_manager') {
    return;
  }
  if (types.some((type) => type !== undefined && !SALES_MANAGER_MANAGEABLE_TYPES.has(type))) {
    apiError(UsersCodes.customerAccountsOnly, { status: HttpStatus.FORBIDDEN });
  }
}

/**
 * Nobody may change their own account type (e.g. office promoting themselves to office_manager); another
 * user with users:write has to do it. Re-sending the current type is not a change.
 */
export function assertNotChangingOwnType(
  ctx: ReadScopeContext | undefined,
  targetUserId: number,
  currentType: string,
  nextType: string | undefined,
): void {
  if (ctx && ctx.user.sub === targetUserId && nextType !== undefined && nextType !== currentType) {
    apiError(UsersCodes.cannotChangeOwnType, { status: HttpStatus.FORBIDDEN });
  }
}
