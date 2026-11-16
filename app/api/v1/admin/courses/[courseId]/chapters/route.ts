import { getActor } from '@/lib/auth/actor';
import { canAuthor } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, failFor, serverError } from '@/lib/http/response';
import { isUuid } from '@/modules/learning';
import { addChapter } from '@/modules/authoring';

export const dynamic = 'force-dynamic';

/** POST /api/v1/admin/courses/{courseId}/chapters (SN-FS-CM-F03). */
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
    if (!canAuthor(actor)) return fail(403, 'forbidden', 'Staff access only.');

    if (!isUuid(courseId)) return fail(404, 'not_found', 'That course does not exist.');

    const result = await addChapter(actor.id, courseId, body);
    if (!result.ok) return failFor(result);

    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
