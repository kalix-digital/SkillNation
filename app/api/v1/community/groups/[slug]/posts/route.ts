import { isSameOrigin } from '@/lib/http/origin';
import {
  enforceRateLimit,
  COMMUNITY_POST_RULE,
  COMMUNITY_WRITE_RULE,
} from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { createCommunityPost } from '@/modules/community';
import { communityRouteFailure, requireCommunityUser } from '../../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ slug: string }> };

/**
 * POST /api/v1/community/groups/{slug}/posts (SN-API-189). Create a text-only post in a published
 * group: title optional (3–120), body 10–5,000. Learner 18+ with current guideline acceptance.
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
    const auth = await requireCommunityUser(request);
    if ('response' in auth) return auth.response;
    const limited = await enforceRateLimit(
      [{ namespace: 'community-post', subject: auth.actor.id }],
      COMMUNITY_POST_RULE,
    );
    if (limited) return limited;
    const writeLimit = await enforceRateLimit(
      [{ namespace: 'community-write-edge', subject: auth.actor.id }],
      COMMUNITY_WRITE_RULE,
    );
    if (writeLimit) return writeLimit;
    const { slug } = await params;
    const result = await createCommunityPost(auth.actor.id, slug, body);
    const failure = communityRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
