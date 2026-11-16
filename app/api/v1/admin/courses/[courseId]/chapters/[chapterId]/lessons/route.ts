import { getActor } from '@/lib/auth/actor';
import { canAuthor } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, failFor, serverError } from '@/lib/http/response';
import { isUuid } from '@/modules/learning';
import { addLesson } from '@/modules/authoring';

export const dynamic = 'force-dynamic';

/** POST /api/v1/admin/courses/{courseId}/chapters/{chapterId}/lessons (SN-API-047, SN-FS-CM-F04). */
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
    if (!canAuthor(actor)) return fail(403, 'forbidden', 'Staff access only.');

    if (!isUuid(courseId) || !isUuid(chapterId)) {
      return fail(404, 'not_found', 'That chapter does not exist.');
    }

    const result = await addLesson(actor.id, courseId, chapterId, body);
    if (!result.ok) return failFor(result);

    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
