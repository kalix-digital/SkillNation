import { getActor } from '@/lib/auth/actor';
import { canAccess, canAuthor } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, failFor, ok, serverError } from '@/lib/http/response';
import { listCourses } from '@/modules/admin';
import { createCourse } from '@/modules/authoring';

export const dynamic = 'force-dynamic';

/** GET /api/v1/admin/courses (SN-FS-ADM-F30). */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;

  try {
    const actor = await getActor(request);
    if (!canAccess(actor, 'courses')) return fail(403, 'forbidden', 'Staff access only.');

    const result = await listCourses(actor.id, { lifecycle: params.get('lifecycle'), limit: params.get('limit') });
    if (!result.ok) {
      return fail(422, 'validation_failed', 'Invalid query parameters.', {
        [result.field]: result.message,
      });
    }
    return ok(result.courses, { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}

/**
 * POST /api/v1/admin/courses (SN-FS-CM-F01, SN-FS-ADM-F34).
 *
 * Admin surfaces the authoring endpoints that SN-API-001 defines for instructors (043…048); R1 has
 * platform content only, so the same operations live under the console and always create a
 * platform-owned draft.
 */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!canAuthor(actor)) return fail(403, 'forbidden', 'Staff access only.');

    const result = await createCourse(actor.id, body);
    if (!result.ok) return failFor(result);

    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
