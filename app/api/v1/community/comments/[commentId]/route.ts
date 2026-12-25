import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, COMMUNITY_WRITE_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { deleteCommunityComment } from '@/modules/community';
import { communityRouteFailure, requireCommunityUser } from '../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ commentId: string }> };

/** DELETE /api/v1/community/comments/{commentId} (SN-API-193). Soft delete an own comment. */
export async function DELETE(request: Request, { params }: Params): Promise<Response> {
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const auth = await requireCommunityUser(request);
    if ('response' in auth) return auth.response;
    const limited = await enforceRateLimit(
      [{ namespace: 'community-write', subject: auth.actor.id }],
      COMMUNITY_WRITE_RULE,
    );
    if (limited) return limited;
    const { commentId } = await params;
    const result = await deleteCommunityComment(auth.actor.id, commentId);
    const failure = communityRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
