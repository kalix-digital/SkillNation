import { getActor } from '@/lib/auth/actor';
import { canAccess } from '@/lib/admin/guard';
import { fail, ok, serverError } from '@/lib/http/response';
import { listCourses } from '@/modules/admin';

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
