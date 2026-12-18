import { getActor } from '@/lib/auth/actor';
import { canManageAi, canReadAiCredits } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { getAiControls, setAiControl } from '@/modules/ai';
import { aiFailure } from '../respond';

export const dynamic = 'force-dynamic';

/** GET /api/v1/admin/ai/controls (SN-API-169). */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!canManageAi(actor) && !canReadAiCredits(actor)) {
      return fail(403, 'forbidden', 'Administrator or Finance access only.');
    }
    return ok(await getAiControls(actor.id), { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}

/** PATCH /api/v1/admin/ai/controls — spend cap, under-18 ceiling, rate limits and kill switch. */
export async function PATCH(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const actor = await getActor(request);
    if (!canManageAi(actor)) return fail(403, 'forbidden', 'Administrator access only.');
    const result = await setAiControl(actor.id, body);
    const failure = aiFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
