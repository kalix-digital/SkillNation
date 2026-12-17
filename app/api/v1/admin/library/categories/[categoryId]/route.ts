import { getActor } from '@/lib/auth/actor';
import { canWrite } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { isUuid } from '@/modules/learning';
import { updateLibraryCategory } from '@/modules/library';
import { libraryFailure } from '../../respond';

export const dynamic = 'force-dynamic';

/** PATCH /api/v1/admin/library/categories/{id} (SN-API-134, SN-FS-LIB-001 F01). */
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
    if (!canWrite(actor, 'library')) return fail(403, 'forbidden', 'Content Manager access only.');
    if (!isUuid(categoryId)) return fail(404, 'not_found', 'That category does not exist.');

    const result = await updateLibraryCategory(actor.id, categoryId, body);
    const failure = libraryFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
