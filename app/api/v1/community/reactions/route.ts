import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, COMMUNITY_REACTION_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { toggleCommunityReaction } from '@/modules/community';
import { communityRouteFailure, requireCommunityUser } from '../respond';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/community/reactions (SN-API-194). Toggle the one Helpful reaction on a post
 * (`{ postId }`) or a comment (`{ commentId }`). Authors cannot mark their own content Helpful.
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
      [{ namespace: 'community-reaction', subject: auth.actor.id }],
      COMMUNITY_REACTION_RULE,
    );
    if (limited) return limited;
    const result = await toggleCommunityReaction(auth.actor.id, body);
    const failure = communityRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
