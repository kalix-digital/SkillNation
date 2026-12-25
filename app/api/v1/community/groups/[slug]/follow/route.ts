import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, COMMUNITY_FOLLOW_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { toggleCommunityFollow } from '@/modules/community';
import { communityRouteFailure, requireCommunityUser } from '../../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ slug: string }> };

/** POST /api/v1/community/groups/{slug}/follow (SN-API-195). Toggle following a published group. */
export async function POST(request: Request, { params }: Params): Promise<Response> {
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const auth = await requireCommunityUser(request);
    if ('response' in auth) return auth.response;
    const limited = await enforceRateLimit(
      [{ namespace: 'community-follow', subject: auth.actor.id }],
      COMMUNITY_FOLLOW_RULE,
    );
    if (limited) return limited;
    const { slug } = await params;
    const result = await toggleCommunityFollow(auth.actor.id, slug);
    const failure = communityRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
