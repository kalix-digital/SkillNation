import { getActor } from '@/lib/auth/actor';
import { canManageOpportunities } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, OPPORTUNITY_ADMIN_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { saveOpportunityListing } from '@/modules/opportunity';
import { adminOpportunityFailure } from '../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

/**
 * PATCH /api/v1/admin/opportunities/listings/{id} (SN-API-207). Administrator only: edit a
 * listing. A material edit of a published or expired listing (title, organisation, apply link,
 * expiry, description) bumps the content version, returns it to `verified` and hides it until a
 * fresh verification record is saved and the listing is published again.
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
    const actor = await getActor(request);
    if (!canManageOpportunities(actor)) return fail(403, 'forbidden', 'Administrator access only.');
    const limited = await enforceRateLimit(
      [{ namespace: 'opportunity-admin', subject: actor.id }],
      OPPORTUNITY_ADMIN_RULE,
    );
    if (limited) return limited;
    const { id } = await params;
    const input = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
    const result = await saveOpportunityListing(actor.id, { ...input, id });
    const failure = adminOpportunityFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
