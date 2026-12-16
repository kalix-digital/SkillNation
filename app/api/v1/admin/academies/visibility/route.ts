import { getActor } from '@/lib/auth/actor';
import { canSwitchAcademyVisibility } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { setAcademyVisibility } from '@/modules/admin';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/admin/academies/visibility (SN-FS-ACA-001 F12, SN-FS-ACA-002).
 * Administrator only: opens or closes the public academy hub via `feature_academies`.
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
    if (!canSwitchAcademyVisibility(actor)) return fail(403, 'forbidden', 'Administrator access only.');

    const result = await setAcademyVisibility(actor.id, body);
    if (!result.ok) {
      return fail(422, 'validation_failed', result.message ?? 'Please correct the request.');
    }

    return ok(result.value);
  } catch {
    return serverError();
  }
}
