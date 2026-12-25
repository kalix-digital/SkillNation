import { isSameOrigin } from '@/lib/http/origin';
import { clientAddress, enforceRateLimit, OPPORTUNITY_CLICK_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { recordOpportunityClick } from '@/modules/opportunity';
import { opportunityRouteFailure, requireOpportunityFlag } from '../../respond';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/opportunities/{slug}/click (SN-API-205). Counts one apply-link click in the
 * aggregate daily counter only (no account, email or IP is stored). A click on an expired or
 * unpublished listing is not counted and answers `{ counted: false }`.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const off = await requireOpportunityFlag();
    if (off) return off;
    const limited = await enforceRateLimit(
      [{ namespace: 'opportunity-click', subject: clientAddress(request) }],
      OPPORTUNITY_CLICK_RULE,
    );
    if (limited) return limited;
    const { slug } = await params;
    const result = await recordOpportunityClick(slug);
    const failure = opportunityRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
