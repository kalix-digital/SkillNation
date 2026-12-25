import { getActor } from '@/lib/auth/actor';
import { canManageOpportunities } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, OPPORTUNITY_ADMIN_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { unpublishOpportunity } from '@/modules/opportunity';
import { adminOpportunityFailure } from '../../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

/**
 * POST /api/v1/admin/opportunities/listings/{id}/unpublish (SN-API-209). Administrator only:
 * hide a published or auto-hidden listing with a reason of 3–500 characters; the audit row
 * records the reason.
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
    if (!canManageOpportunities(actor)) return fail(403, 'forbidden', 'Administrator access only.');
    const limited = await enforceRateLimit(
      [{ namespace: 'opportunity-admin', subject: actor.id }],
      OPPORTUNITY_ADMIN_RULE,
    );
    if (limited) return limited;
    const { id } = await params;
    const result = await unpublishOpportunity(actor.id, id, body);
    const failure = adminOpportunityFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
