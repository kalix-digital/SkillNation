import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, OPPORTUNITY_REPORT_RULE } from '@/lib/rate-limit';
import { fail, serverError } from '@/lib/http/response';
import { reportOpportunity } from '@/modules/opportunity';
import { opportunityRouteFailure, requireOpportunityUser } from '../../respond';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/opportunities/{slug}/report (SN-API-204). Report a listing with a category and
 * optional detail (≤ 500 chars). Any signed-in, email-verified account may report. One open
 * report per account per listing; a third distinct reporter auto-hides the listing.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const auth = await requireOpportunityUser(request);
    if ('response' in auth) return auth.response;
    const limited = await enforceRateLimit(
      [{ namespace: 'opportunity-report', subject: auth.actor.id }],
      OPPORTUNITY_REPORT_RULE,
    );
    if (limited) return limited;
    const { slug } = await params;
    const result = await reportOpportunity(auth.actor.id, slug, body);
    const failure = opportunityRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
