import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { authoringFailure, canAuthorCourses } from '@/lib/instructor/guard';
import { moveChapter } from '@/modules/authoring';
import { isUuid } from '@/modules/learning';

export const dynamic = 'force-dynamic';

/**
 * PATCH /api/v1/instructor/courses/{courseId}/chapters/reorder (SN-API-046, SN-FS-CM-F03).
 * One-step moves: `{ chapterId, direction: "up" | "down" }`, matching the admin console's shape.
 */
export async function PATCH(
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
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!canAuthorCourses(actor)) {
      return fail(403, 'instructor_not_approved', 'Instructor access is not active for this account.');
    }

    if (!isUuid(courseId)) return fail(404, 'not_found', 'That course does not exist.');

    const chapterId = String((body as Record<string, unknown> | null)?.chapterId ?? '');
    if (!isUuid(chapterId)) return fail(404, 'not_found', 'That chapter does not exist.');

    const result = await moveChapter(actor.id, courseId, chapterId, body);
    if (!result.ok) return authoringFailure(result);

    return ok(result.value);
  } catch {
    return serverError();
  }
}
