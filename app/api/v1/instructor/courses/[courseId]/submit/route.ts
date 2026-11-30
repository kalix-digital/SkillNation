import { getActor } from '@/lib/auth/actor';
import { canAuthor } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { canAuthorCourses } from '@/lib/instructor/guard';
import { submitCourse } from '@/modules/moderation';
import { isUuid } from '@/modules/learning';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/instructor/courses/{courseId}/submit (SN-API-049, SN-FS-CM-001 F13).
 *
 * Either an approved instructor submitting their own course, or staff who author platform courses
 * (SN-FS-CM-001 §9 gives an administrator that right); ownership itself is decided by
 * `identity.can_author_course` inside `submit_course`, never by this check.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ courseId: string }> },
): Promise<Response> {
  const { courseId } = await params;

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!canAuthorCourses(actor) && !canAuthor(actor)) {
      return fail(403, 'instructor_not_approved', 'Instructor access is not active for this account.');
    }

    if (!isUuid(courseId)) return fail(404, 'not_found', 'That course does not exist.');

    const outcome = await submitCourse(actor.id, courseId);
    if (!outcome.ok) {
      switch (outcome.code) {
        case 'not_ready':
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
      submittedAt: outcome.course.submittedAt,
    });
  } catch {
    return serverError();
  }
}
