import { getActor } from '@/lib/auth/actor';
import { canWrite } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { isUuid } from '@/modules/learning';
import { setLibraryResourceStatus } from '@/modules/library';
import { libraryFailure } from '../../../respond';

export const dynamic = 'force-dynamic';

/** POST /api/v1/admin/library/resources/{id}/status (SN-API-137, SN-FS-LIB-001 F05/F12). */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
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
    if (!isUuid(id)) return fail(404, 'not_found', 'That resource does not exist.');

    const result = await setLibraryResourceStatus(actor.id, id, body);
    const failure = libraryFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
