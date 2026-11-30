import { getActor } from '@/lib/auth/actor';
import { canModerate } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { decideCourse } from '@/modules/moderation';
import { isUuid } from '@/modules/learning';

export const dynamic = 'force-dynamic';

/** POST /api/v1/admin/courses/{courseId}/decision (SN-API-104, F14, SN-FS-ADM-001 F30/F31). */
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
    if (!canModerate(actor)) return fail(403, 'forbidden', 'Staff access only.');

    if (!isUuid(courseId)) return fail(404, 'not_found', 'That course does not exist.');

    const outcome = await decideCourse(actor.id, courseId, body);
    if (!outcome.ok) {
      switch (outcome.code) {
        case 'validation_failed':
          return fail(422, 'validation_failed', outcome.message, outcome.fields);
        case 'not_found':
          return fail(404, 'not_found', outcome.message);
        case 'invalid_state':
          return fail(409, 'invalid_state', outcome.message);
        case 'forbidden':
          return fail(403, 'forbidden', outcome.message);
        case 'unauthenticated':
          return fail(401, 'unauthenticated', outcome.message);
      }
    }

    return ok({
      id: outcome.course.id,
      lifecycle: outcome.course.lifecycle,
      moderation: outcome.course.moderation,
      decidedAt: new Date().toISOString(),
    });
  } catch {
    return serverError();
  }
}
