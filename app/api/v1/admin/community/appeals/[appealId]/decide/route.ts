import { getActor } from '@/lib/auth/actor';
import { canManageCommunity } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, COMMUNITY_ADMIN_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { decideCommunityAppeal } from '@/modules/community';
import { adminCommunityFailure } from '../../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ appealId: string }> };

/**
 * POST /api/v1/admin/community/appeals/{appealId}/decide (SN-API-200). Decide an appeal as
 * `upheld` or `overturned` with a short note. Administrator only, and never the original moderator.
 */
export async function POST(request: Request, { params }: Params): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const actor = await getActor(request);
    if (!canManageCommunity(actor)) return fail(403, 'forbidden', 'Administrator access only.');
    const limited = await enforceRateLimit(
      [{ namespace: 'community-admin', subject: actor.id }],
      COMMUNITY_ADMIN_RULE,
    );
    if (limited) return limited;
    const { appealId } = await params;
    const result = await decideCommunityAppeal(actor.id, appealId, body);
    const failure = adminCommunityFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
