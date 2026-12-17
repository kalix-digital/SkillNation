import { getActor } from '@/lib/auth/actor';
import { canWrite } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { isUuid } from '@/modules/learning';
import { readResourceRequest, updateLibraryResource } from '@/modules/library';
import { libraryFailure } from '../../respond';

export const dynamic = 'force-dynamic';

/** PATCH /api/v1/admin/library/resources/{id} (SN-API-136, SN-FS-LIB-001 F04/F12). */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const actor = await getActor(request);
    if (!canWrite(actor, 'library')) return fail(403, 'forbidden', 'Content Manager access only.');
    if (!isUuid(id)) return fail(404, 'not_found', 'That resource does not exist.');

    const parsed = await readResourceRequest(request);
    if (!parsed) return fail(400, 'invalid_json', 'Send multipart form data or a JSON object.');

    const result = await updateLibraryResource(actor.id, id, parsed.body, parsed.uploads);
    const failure = libraryFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
