import { getActor } from '@/lib/auth/actor';
import { canModerateOpportunities } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, OPPORTUNITY_ADMIN_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { moderateOpportunityReport } from '@/modules/opportunity';
import { adminOpportunityFailure } from '../../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ reportId: string }> };

/**
 * POST /api/v1/admin/opportunities/reports/{reportId}/actions (SN-API-210). `community_moderator`,
 * Administrator and Super Administrator: dismiss, keep hidden (`hide`) or restore; `remove` is
 * Administrator-only. The action writes the audit row and sends the reporter an outcome notice.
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
    if (!canModerateOpportunities(actor)) return fail(403, 'forbidden', 'Community moderator access only.');
    const limited = await enforceRateLimit(
      [{ namespace: 'opportunity-admin', subject: actor.id }],
      OPPORTUNITY_ADMIN_RULE,
    );
    if (limited) return limited;
    const { reportId } = await params;
    const result = await moderateOpportunityReport(actor.id, reportId, body);
    const failure = adminOpportunityFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
