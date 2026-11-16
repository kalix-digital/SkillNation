import { getActor } from '@/lib/auth/actor';
import { canWrite } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { updateCategory } from '@/modules/admin';
import { isUuid } from '@/modules/learning';

export const dynamic = 'force-dynamic';

/** PATCH /api/v1/admin/categories/{id} (SN-API-106). */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ categoryId: string }> },
): Promise<Response> {
  const { categoryId } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!canWrite(actor, 'categories')) return fail(403, 'forbidden', 'Staff access only.');

    if (!isUuid(categoryId)) return fail(404, 'not_found', 'That category does not exist.');

    const result = await updateCategory(actor.id, categoryId, body);
    if (!result.ok) {
      if (result.code === 'not_found') return fail(404, 'not_found', 'That category does not exist.');
      return fail(422, 'validation_failed', result.message ?? 'Please correct the request.');
    }

    return ok(result.value);
  } catch {
    return serverError();
  }
}
