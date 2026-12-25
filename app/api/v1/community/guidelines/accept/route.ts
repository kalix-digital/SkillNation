import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, COMMUNITY_GUIDELINES_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { acceptCommunityGuidelines } from '@/modules/community';
import { communityRouteFailure, requireCommunityUser } from '../../respond';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/community/guidelines/accept (SN-API-197). Record acceptance of the current
 * Community Guidelines version (`{ version }`). Learner 18+; a new version needs a new acceptance.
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
    const auth = await requireCommunityUser(request);
    if ('response' in auth) return auth.response;
    const limited = await enforceRateLimit(
      [{ namespace: 'community-guidelines', subject: auth.actor.id }],
      COMMUNITY_GUIDELINES_RULE,
    );
    if (limited) return limited;
    const result = await acceptCommunityGuidelines(auth.actor.id, body);
    const failure = communityRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
