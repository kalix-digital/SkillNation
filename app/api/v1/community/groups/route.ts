import { clientAddress, enforceRateLimit, COMMUNITY_READ_RULE } from '@/lib/rate-limit';
import { ok, serverError } from '@/lib/http/response';
import { listCommunityGroups } from '@/modules/community';
import { communityRouteFailure, requireCommunityFlag } from '../respond';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/community/groups (SN-API-186). Public list of published groups and active purpose
 * categories with real member and post counts. There is no cross-group post feed.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const off = await requireCommunityFlag();
    if (off) return off;
    const limited = await enforceRateLimit(
      [{ namespace: 'community-read', subject: clientAddress(request) }],
      COMMUNITY_READ_RULE,
    );
    if (limited) return limited;
    const result = await listCommunityGroups();
    const failure = communityRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value, { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}
