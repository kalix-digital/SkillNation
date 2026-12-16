import { toolsEnabled } from '@/lib/settings';
import { fail, ok, serverError } from '@/lib/http/response';
import { listTools } from '@/modules/tools';

export const dynamic = 'force-dynamic';

/** GET /api/v1/tools (SN-API-122, SN-FS-TOOLS-001 F01/F13). 404 while the hub flag is closed. */
export async function GET(request: Request): Promise<Response> {
  try {
    if (!(await toolsEnabled())) return fail(404, 'not_found', 'Not found.');

    const params = new URL(request.url).searchParams;
    const { items, error } = await listTools({
      category: params.get('category'),
      q: params.get('q'),
    });

    if (error) {
      return fail(422, 'validation_failed', 'Invalid query parameters.', {
        [error.field]: error.message,
      });
    }

    return ok(items, { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}
