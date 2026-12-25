import { getActor } from '@/lib/auth/actor';
import { canModerateCommunity } from '@/lib/admin/guard';
import { enforceRateLimit, COMMUNITY_ADMIN_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { getCommunityAdminOverview } from '@/modules/community';
import { adminCommunityFailure } from '../respond';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/admin/community/overview (SN-API-198). Staff overview for `community_moderator`,
 * Administrator and Super Administrator: queue counts, groups, categories, reports, restrictions,
 * appeals and guideline versions. Reporter identity is visible to staff only.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!canModerateCommunity(actor)) return fail(403, 'forbidden', 'Community moderator access only.');
    const limited = await enforceRateLimit(
      [{ namespace: 'community-admin', subject: actor.id }],
      COMMUNITY_ADMIN_RULE,
    );
    if (limited) return limited;
    const result = await getCommunityAdminOverview(actor.id);
    const failure = adminCommunityFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value, { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}
