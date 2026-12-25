import { getActor } from '@/lib/auth/actor';
import { canModerateOpportunities } from '@/lib/admin/guard';
import { enforceRateLimit, OPPORTUNITY_ADMIN_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { getOpportunityAdminOverview } from '@/modules/opportunity';
import { adminOpportunityFailure } from '../respond';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/admin/opportunities/overview (SN-API-206). Listings by state with report queue,
 * verification records, click counts and recent audit rows for `community_moderator`,
 * Administrator and Super Administrator. Reporter identity is visible to staff only.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!canModerateOpportunities(actor)) return fail(403, 'forbidden', 'Community moderator access only.');
    const limited = await enforceRateLimit(
      [{ namespace: 'opportunity-admin', subject: actor.id }],
      OPPORTUNITY_ADMIN_RULE,
    );
    if (limited) return limited;
    const result = await getOpportunityAdminOverview(actor.id);
    const failure = adminOpportunityFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value, { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}
