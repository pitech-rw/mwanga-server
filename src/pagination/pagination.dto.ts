import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from './pagination.js';

/**
 * Opt-in keyset pagination for list endpoints. Without `limit` or `cursor` an endpoint returns its
 * whole list, as before. With either, it returns at most `limit` rows, newest first, and sets the
 * `X-Next-Cursor` response header when more rows follow.
 */
export class PaginationQueryDto {
  @ApiPropertyOptional({
    description: `Page size (1–${MAX_PAGE_SIZE}). Turns on pagination; defaults to ${DEFAULT_PAGE_SIZE} when only \`cursor\` is sent.`,
    minimum: 1,
    maximum: MAX_PAGE_SIZE,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  limit?: number;

  @ApiPropertyOptional({
    description:
      'Opaque cursor from the previous page’s `X-Next-Cursor` response header. Send it unchanged to get the next page.',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  cursor?: string;
}
