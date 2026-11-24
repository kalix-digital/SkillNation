import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { authoringFailure, canAuthorCourses } from '@/lib/instructor/guard';
import { updateLesson } from '@/modules/authoring';
import { isUuid } from '@/modules/learning';

export const dynamic = 'force-dynamic';

/** PATCH /api/v1/instructor/courses/{courseId}/lessons/{lessonId} (SN-API-048, SN-FS-CM-F04/F11). */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ courseId: string; lessonId: string }> },
): Promise<Response> {
  const { courseId, lessonId } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!canAuthorCourses(actor)) {
      return fail(403, 'instructor_not_approved', 'Instructor access is not active for this account.');
    }

    if (!isUuid(courseId)) return fail(404, 'not_found', 'That course does not exist.');
    if (!isUuid(lessonId)) return fail(404, 'not_found', 'That lesson does not exist.');

    const result = await updateLesson(actor.id, courseId, lessonId, body);
    if (!result.ok) return authoringFailure(result);

    return ok(result.value);
  } catch {
    return serverError();
  }
}
