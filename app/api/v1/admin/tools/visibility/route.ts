import { getActor } from '@/lib/auth/actor';
import { canSwitchToolsVisibility } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { setToolsVisibility } from '@/modules/tools';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/admin/tools/visibility (SN-FS-TOOLS-001 F13, SN-BR-420).
 * Administrator only: opens or closes the public Free Tools hub via `feature_tools`.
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
    if (!canSwitchToolsVisibility(actor)) return fail(403, 'forbidden', 'Administrator access only.');

    const result = await setToolsVisibility(actor.id, body);
    if (!result.ok) {
      return fail(422, 'validation_failed', result.message ?? 'Please correct the request.');
    }

    return ok(result.value);
  } catch {
    return serverError();
  }
}
