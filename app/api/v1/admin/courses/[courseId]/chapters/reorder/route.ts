import { getActor } from '@/lib/auth/actor';
import { canAuthor } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, failFor, ok, serverError } from '@/lib/http/response';
import { isUuid } from '@/modules/learning';
import { moveChapter } from '@/modules/authoring';

export const dynamic = 'force-dynamic';

/**
 * PATCH /api/v1/admin/courses/{courseId}/chapters/reorder (SN-FS-CM-F03, SN-API-046 shape).
 * The console offers one-step moves, so the body is `{ chapterId, direction: "up" | "down" }`
 * rather than a whole list.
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
    if (!canAuthor(actor)) return fail(403, 'forbidden', 'Staff access only.');

    const chapterId = (body as Record<string, unknown> | null)?.chapterId;
    if (typeof chapterId !== 'string' || !isUuid(chapterId)) {
      return fail(422, 'validation_failed', 'Choose a chapter to move.');
    }
    if (!isUuid(courseId)) return fail(404, 'not_found', 'That course does not exist.');

    const result = await moveChapter(actor.id, courseId, chapterId, body);
    if (!result.ok) return failFor(result);

    return ok(result.value);
  } catch {
    return serverError();
  }
}
