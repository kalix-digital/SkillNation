import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { getMyEnrolment } from '@/modules/enrolment';
import { isUuid } from '@/modules/learning';

export const dynamic = 'force-dynamic';

/** GET /api/v1/me/enrolments/{courseId} (SN-API-022). Learners only ever see their own. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ courseId: string }> },
): Promise<Response> {
  const { courseId } = await params;

  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    if (!isUuid(courseId)) return fail(404, 'not_found', 'You are not enrolled in that course.');

    const detail = await getMyEnrolment(actor.id, courseId);
    if (!detail) return fail(404, 'not_found', 'You are not enrolled in that course.');

    return ok(detail);
  } catch {
    return serverError();
  }
}
