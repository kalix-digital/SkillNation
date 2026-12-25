import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, COMMUNITY_WRITE_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { deleteCommunityPost, editCommunityPost } from '@/modules/community';
import { communityRouteFailure, requireCommunityUser } from '../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ postId: string }> };

/**
 * PATCH /api/v1/community/posts/{postId} (SN-API-190). Edit an own post inside the 30-minute
 * window; the database refuses late edits with `edit_window_closed`.
 */
export async function PATCH(request: Request, { params }: Params): Promise<Response> {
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
      [{ namespace: 'community-write', subject: auth.actor.id }],
      COMMUNITY_WRITE_RULE,
    );
    if (limited) return limited;
    const { postId } = await params;
    const result = await editCommunityPost(auth.actor.id, postId, body);
    const failure = communityRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}

/** DELETE /api/v1/community/posts/{postId} (SN-API-191). Soft delete an own post. */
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
    const { postId } = await params;
    const result = await deleteCommunityPost(auth.actor.id, postId);
    const failure = communityRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
