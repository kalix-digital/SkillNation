import { getActor } from '@/lib/auth/actor';
import { canAuthor } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, failFor, ok, serverError } from '@/lib/http/response';
import { isUuid } from '@/modules/learning';
import { updateCourse } from '@/modules/authoring';

export const dynamic = 'force-dynamic';

/** PATCH /api/v1/admin/courses/{courseId} (SN-FS-CM-F02). Metadata stays editable after publication. */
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

    if (!isUuid(courseId)) return fail(404, 'not_found', 'That course does not exist.');

    const result = await updateCourse(actor.id, courseId, body);
    if (!result.ok) return failFor(result);

    return ok(result.value);
  } catch {
    return serverError();
  }
}
