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
