import { libraryEnabled } from '@/lib/settings';
import { fail, ok, serverError } from '@/lib/http/response';
import { clientAddress, enforceRateLimit, LIBRARY_LIST_RULE } from '@/lib/rate-limit';
import { listPublicResources, parsePublicListInput } from '@/modules/library';

export const dynamic = 'force-dynamic';

/** GET /api/v1/library (SN-API-124, SN-FS-LIB-001 F06). 404 while `feature_library` is off. */
export async function GET(request: Request): Promise<Response> {
  try {
    if (!(await libraryEnabled())) return fail(404, 'not_found', 'Not found.');

    const limited = await enforceRateLimit(
      [{ namespace: 'library-list', subject: clientAddress(request) }],
      LIBRARY_LIST_RULE,
    );
    if (limited) return limited;

    const params = new URL(request.url).searchParams;
    const parsed = parsePublicListInput({
      search: params.get('q') ?? params.get('search'),
      category: params.get('category'),
      tag: params.get('tag'),
      type: params.get('type'),
      academy: params.get('academy'),
      sort: params.get('sort'),
      page: params.get('page'),
    });
    if (!parsed.ok) {
      return fail(422, 'validation_failed', parsed.message, { [parsed.field]: parsed.message });
    }

    const result = await listPublicResources(parsed.query);
    const response = ok(result.items, {
      nextCursor: result.hasMore ? String(result.page + 1) : null,
      hasMore: result.hasMore,
    });
    response.headers.set('X-Total-Count', String(result.total));
    response.headers.set('X-Page', String(result.page));
    response.headers.set('X-Page-Size', String(result.pageSize));
    return response;
  } catch {
    return serverError();
  }
}
