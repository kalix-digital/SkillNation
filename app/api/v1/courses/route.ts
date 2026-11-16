import { listCourses } from '@/modules/catalogue';
import { fail, ok, serverError } from '@/lib/http/response';

export const dynamic = 'force-dynamic';

/** GET /api/v1/courses (SN-API-011). */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  try {
    const { result, error } = await listCourses({
      search: params.get('search'),
      category: params.get('category'),
      price: params.get('price'),
      sort: params.get('sort'),
      limit: params.get('limit'),
      cursor: params.get('cursor'),
    });

    if (error) {
      return fail(422, 'validation_failed', 'Invalid query parameters.', {
        [error.field]: error.message,
      });
    }

    return ok(result.items, {
      nextCursor: result.nextCursor,
      hasMore: result.nextCursor !== null,
    });
  } catch {
    return serverError();
  }
}
