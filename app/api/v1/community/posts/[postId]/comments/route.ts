import { isSameOrigin } from '@/lib/http/origin';
import {
  enforceRateLimit,
  COMMUNITY_COMMENT_RULE,
  COMMUNITY_WRITE_RULE,
} from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { createCommunityComment } from '@/modules/community';
import { communityRouteFailure, requireCommunityUser } from '../../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ postId: string }> };

/**
 * POST /api/v1/community/posts/{postId}/comments (SN-API-192). Add a comment (1–2,000 chars) or a
 * one-level reply (`parentId` optional, must be on the same post). Learner 18+.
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
      [{ namespace: 'community-comment', subject: auth.actor.id }],
      COMMUNITY_COMMENT_RULE,
    );
    if (limited) return limited;
    const writeLimit = await enforceRateLimit(
      [{ namespace: 'community-write', subject: auth.actor.id }],
      COMMUNITY_WRITE_RULE,
    );
    if (writeLimit) return writeLimit;
    const { postId } = await params;
    const result = await createCommunityComment(auth.actor.id, postId, body);
    const failure = communityRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
