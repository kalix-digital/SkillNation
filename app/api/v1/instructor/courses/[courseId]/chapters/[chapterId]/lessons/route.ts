import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, serverError } from '@/lib/http/response';
import { authoringFailure, canAuthorCourses } from '@/lib/instructor/guard';
import { addLesson } from '@/modules/authoring';
import { isUuid } from '@/modules/learning';

export const dynamic = 'force-dynamic';

/** POST /api/v1/instructor/courses/{courseId}/chapters/{chapterId}/lessons (SN-API-047, SN-FS-CM-F04). */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ courseId: string; chapterId: string }> },
): Promise<Response> {
  const { courseId, chapterId } = await params;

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
    if (!isUuid(chapterId)) return fail(404, 'not_found', 'That chapter does not exist.');

    const result = await addLesson(actor.id, courseId, chapterId, body);
    if (!result.ok) return authoringFailure(result);

    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
