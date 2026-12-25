import { getActor } from '@/lib/auth/actor';
import { canManageOpportunities } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, OPPORTUNITY_ADMIN_RULE } from '@/lib/rate-limit';
import { fail, serverError } from '@/lib/http/response';
import { saveOpportunityListing } from '@/modules/opportunity';
import { adminOpportunityFailure } from '../respond';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/admin/opportunities/listings (SN-API-207). Administrator only: create a listing
 * as draft. Required fields, the https-only apply link and the 180-day expiry rule are checked
 * here and in `opportunity.save_listing`, which writes the audit row.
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
    const actor = await getActor(request);
    if (!canManageOpportunities(actor)) return fail(403, 'forbidden', 'Administrator access only.');
    const limited = await enforceRateLimit(
      [{ namespace: 'opportunity-admin', subject: actor.id }],
      OPPORTUNITY_ADMIN_RULE,
    );
    if (limited) return limited;
    const result = await saveOpportunityListing(actor.id, body);
    const failure = adminOpportunityFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
