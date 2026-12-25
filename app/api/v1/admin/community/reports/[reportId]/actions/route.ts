import { getActor } from '@/lib/auth/actor';
import { canModerateCommunity } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, COMMUNITY_ADMIN_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { moderateCommunityReport } from '@/modules/community';
import { adminCommunityFailure } from '../../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ reportId: string }> };

/**
 * POST /api/v1/admin/community/reports/{reportId}/actions (SN-API-199). Hide, remove, restore,
 * warn, mute, ban or resolve with a reason category and a short note. Every action is audited.
 * Self-moderation and a missing second reviewer for a non-Administrator ban are refused.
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
    const actor = await getActor(request);
    if (!canModerateCommunity(actor)) return fail(403, 'forbidden', 'Community moderator access only.');
    const limited = await enforceRateLimit(
      [{ namespace: 'community-admin', subject: actor.id }],
      COMMUNITY_ADMIN_RULE,
    );
    if (limited) return limited;
    const { reportId } = await params;
    const result = await moderateCommunityReport(actor.id, reportId, body);
    const failure = adminCommunityFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
