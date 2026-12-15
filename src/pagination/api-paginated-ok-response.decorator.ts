import { ApiOkResponse } from '@nestjs/swagger';
import { NEXT_CURSOR_HEADER } from './pagination.js';

/** 200 response of a list endpoint with opt-in pagination (see `PaginationQueryDto`). */
export function ApiPaginatedOkResponse(description: string) {
  return ApiOkResponse({
    description: `${description}. With \`limit\` or \`cursor\`: one page, newest first.`,
    headers: {
      [NEXT_CURSOR_HEADER]: {
        description: 'Cursor for the next page. Absent on the last page, and when the request does not page.',
        schema: { type: 'string' },
      },
    },
  });
}
