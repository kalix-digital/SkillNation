import { getActor } from '@/lib/auth/actor';
import { canSwitchLibraryVisibility } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { setLibraryVisibility } from '@/modules/library';
import { libraryFailure } from '../respond';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/admin/library/visibility (SN-FS-LIB-001 F18).
 * Administrator only: opens or closes the public Library hub via `feature_library`.
 */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const actor = await getActor(request);
    if (!canSwitchLibraryVisibility(actor)) return fail(403, 'forbidden', 'Administrator access only.');

    const result = await setLibraryVisibility(actor.id, body);
    const failure = libraryFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
