import { NextResponse } from 'next/server';
import { getActor } from '@/lib/auth/actor';
import { canAuthor } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, failFor, ok, serverError } from '@/lib/http/response';
import { isUuid } from '@/modules/learning';
import { deleteLesson, updateLesson } from '@/modules/authoring';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ courseId: string; lessonId: string }> };

/** PATCH /api/v1/admin/courses/{courseId}/lessons/{lessonId} (SN-API-048, SN-FS-CM-F04). */
export async function PATCH(request: Request, { params }: Params): Promise<Response> {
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
    if (!canAuthor(actor)) return fail(403, 'forbidden', 'Staff access only.');

    if (!isUuid(courseId) || !isUuid(lessonId)) {
      return fail(404, 'not_found', 'That lesson does not exist.');
    }

    const result = await updateLesson(actor.id, courseId, lessonId, body);
    if (!result.ok) return failFor(result);

    return ok(result.value);
  } catch {
    return serverError();
  }
}

/** DELETE …/lessons/{lessonId} (draft-only; SN-BR-305 completion records stay intact). */
export async function DELETE(request: Request, { params }: Params): Promise<Response> {
  const { courseId, lessonId } = await params;

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!canAuthor(actor)) return fail(403, 'forbidden', 'Staff access only.');

    if (!isUuid(courseId) || !isUuid(lessonId)) {
      return fail(404, 'not_found', 'That lesson does not exist.');
    }

    const result = await deleteLesson(actor.id, courseId, lessonId);
    if (!result.ok) return failFor(result);

    return new NextResponse(null, { status: 204 });
  } catch {
    return serverError();
  }
}
