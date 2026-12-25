import { getActor } from '@/lib/auth/actor';
import { clientAddress, enforceRateLimit, COMMUNITY_READ_RULE } from '@/lib/rate-limit';
import { ok, serverError } from '@/lib/http/response';
import { getCommunityPost } from '@/modules/community';
import { communityRouteFailure, requireCommunityFlag } from '../../../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ slug: string; postId: string }> };

/**
 * GET /api/v1/community/groups/{slug}/posts/{postId} (SN-API-188). A post with its comments and
 * one-level replies. Public; a hidden post is visible to its own author only.
 */
export async function GET(request: Request, { params }: Params): Promise<Response> {
  try {
    const off = await requireCommunityFlag();
    if (off) return off;
    const limited = await enforceRateLimit(
      [{ namespace: 'community-read', subject: clientAddress(request) }],
      COMMUNITY_READ_RULE,
    );
    if (limited) return limited;
    const { postId } = await params;
    const actor = await getActor(request).catch(() => null);
    const result = await getCommunityPost(postId, actor?.id ?? null);
    const failure = communityRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
