import { getActor } from '@/lib/auth/actor';
import { canWrite } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { setCourseLifecycle } from '@/modules/admin';
import { isUuid } from '@/modules/learning';

export const dynamic = 'force-dynamic';

/** POST /api/v1/admin/courses/{courseId}/publish (SN-API-105). Publish, unpublish or archive. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ courseId: string }> },
): Promise<Response> {
  const { courseId } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!canWrite(actor, 'courses')) return fail(403, 'forbidden', 'Staff access only.');

    if (!isUuid(courseId)) return fail(404, 'course_not_found', 'That course does not exist.');

    const result = await setCourseLifecycle(actor.id, courseId, body);
    if (!result.ok) {
      if (result.code === 'not_found') {
        return fail(404, 'course_not_found', 'That course does not exist.');
      }
      if (result.code === 'course_not_approved') {
        return fail(409, 'conflict', 'Approve the course before publishing it.');
      }
      if (result.code === 'course_has_no_lessons') {
        return fail(409, 'conflict', 'A course needs at least one published lesson.');
      }
      if (result.code === 'invalid_transition') {
        return fail(409, 'conflict', 'That lifecycle change is not allowed from the current state.');
      }
      return fail(422, 'validation_failed', result.message ?? 'Please correct the request.');
    }

    return ok(result.value);
  } catch {
    return serverError();
  }
}
