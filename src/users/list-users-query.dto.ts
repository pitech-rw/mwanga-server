import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional } from 'class-validator';
import { USER_TYPE_NAMES, type UserTypeName } from '../auth/permission-catalog.js';
import { PaginationQueryDto } from '../pagination/pagination.dto.js';

function parseQueryBoolean(value: unknown): boolean | undefined {
  if (value === true || value === 'true' || value === '1') {
    return true;
  }
  if (value === false || value === 'false' || value === '0') {
    return false;
  }
  return undefined;
}

export class ListUsersQueryDto extends PaginationQueryDto {
  /** When set, only users of this role type are returned (e.g. rider for bike assignment). */
  @IsOptional()
  @IsIn(USER_TYPE_NAMES)
  type?: UserTypeName;

  /** When true, omit deactivated accounts (for assignment pickers). */
  @IsOptional()
  @Transform(({ value }) => parseQueryBoolean(value))
  @IsBoolean()
  activeOnly?: boolean;

  /**
   * Riders only: true keeps registered riders (wallet opened via POST /users/riders),
   * false keeps riders still waiting for registration. Other user types are unaffected.
   */
  @IsOptional()
  @Transform(({ value }) => parseQueryBoolean(value))
  @IsBoolean()
  registered?: boolean;
}
