import { NextResponse } from 'next/server';
import { getActor } from '@/lib/auth/actor';
import { canAuthor } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, failFor, ok, serverError } from '@/lib/http/response';
import { isUuid } from '@/modules/learning';
import { deleteChapter, renameChapter } from '@/modules/authoring';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ courseId: string; chapterId: string }> };

/** PATCH /api/v1/admin/courses/{courseId}/chapters/{chapterId} (SN-FS-CM-F03: rename). */
export async function PATCH(request: Request, { params }: Params): Promise<Response> {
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

    const result = await renameChapter(actor.id, courseId, chapterId, body);
    if (!result.ok) return failFor(result);

    return ok(result.value);
  } catch {
    return serverError();
  }
}

/** DELETE …/chapters/{chapterId} (SN-FS-CM-F03: structural deletion is draft-only). */
export async function DELETE(request: Request, { params }: Params): Promise<Response> {
  const { courseId, chapterId } = await params;

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!canAuthor(actor)) return fail(403, 'forbidden', 'Staff access only.');

    if (!isUuid(courseId) || !isUuid(chapterId)) {
      return fail(404, 'not_found', 'That chapter does not exist.');
    }

    const result = await deleteChapter(actor.id, courseId, chapterId);
    if (!result.ok) return failFor(result);

    return new NextResponse(null, { status: 204 });
  } catch {
    return serverError();
  }
}
