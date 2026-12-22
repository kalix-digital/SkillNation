import { getActor } from '@/lib/auth/actor';
import { canManageStudio, canReadStudioAdmin } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import {
  getAdminStudioOverview,
  saveStudioPricing,
  setStudioFeatureFlag,
  setStudioFontEnabled,
  type StudioResult,
} from '@/modules/studio';
import { adminStudioFailure } from './respond';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/admin/studio (SN-API-185). Administrator, Finance Manager and Super Administrator
 * read the feature flag, fonts, prices, queue depth, failed jobs and usage/cost overview. Finance
 * has no write path.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!canReadStudioAdmin(actor)) return fail(403, 'forbidden', 'Administrator or Finance access only.');
    const result = await getAdminStudioOverview(actor.id);
    const failure = adminStudioFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value, { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}

/**
 * PATCH /api/v1/admin/studio (SN-185). Administrator only: `{ featureStudio: boolean }` opens or
 * closes the Studio flag, or `{ fontId, enabled }` toggles an approved font. Both are audited.
 */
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
    if (!canManageStudio(actor)) return fail(403, 'forbidden', 'Administrator access only.');
    const input = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
    const result: StudioResult<unknown> =
      'featureStudio' in input
        ? await setStudioFeatureFlag(actor.id, input)
        : 'fontId' in input
          ? await setStudioFontEnabled(actor.id, input)
          : { ok: false, code: 'validation_failed', message: 'Send featureStudio or fontId with enabled.' };
    const failure = adminStudioFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}

/**
 * POST /api/v1/admin/studio (SN-185). Administrator only: `{ operation, creditCost, isActive }`
 * saves one Studio price through the audited pricing function; future holds use it.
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
    if (!canManageStudio(actor)) return fail(403, 'forbidden', 'Administrator access only.');
    const result = await saveStudioPricing(actor.id, body);
    const failure = adminStudioFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
