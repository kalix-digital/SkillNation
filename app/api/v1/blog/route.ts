import { fail, ok, serverError } from '@/lib/http/response';
import { listPublicBlogPosts, parsePublicBlogInput } from '@/modules/blog';

export const dynamic = 'force-dynamic';

/** GET /api/v1/blog (SN-API-128, SN-FS-CH-001 F08). Published posts only. */
export async function GET(request: Request): Promise<Response> {
  try {
    const params = new URL(request.url).searchParams;
    const parsed = parsePublicBlogInput({
      q: params.get('q') ?? params.get('search'),
      category: params.get('category'),
      tag: params.get('tag'),
      page: params.get('page'),
    });
    if (!parsed.ok) {
      return fail(422, 'validation_failed', parsed.message, { [parsed.field]: parsed.message });
    }
    const result = await listPublicBlogPosts(parsed.query);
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
