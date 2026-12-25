import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, COMMUNITY_REPORT_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { reportCommunityItem } from '@/modules/community';
import { communityRouteFailure, requireCommunityUser } from '../respond';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/community/reports (SN-API-196). Report a post or comment with a category and an
 * optional detail (≤ 500 chars). Any signed-in, email-verified account may report, including an
 * under-18 account. One open report per account per item; a third distinct reporter auto-hides it.
 */
export async function POST(request: Request): Promise<Response> {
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
      [{ namespace: 'community-report', subject: auth.actor.id }],
      COMMUNITY_REPORT_RULE,
    );
    if (limited) return limited;
    const result = await reportCommunityItem(auth.actor.id, body);
    const failure = communityRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
