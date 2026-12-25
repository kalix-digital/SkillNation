import { clientAddress, enforceRateLimit, OPPORTUNITY_READ_RULE } from '@/lib/rate-limit';
import { ok, serverError } from '@/lib/http/response';
import { getOpportunity } from '@/modules/opportunity';
import { opportunityRouteFailure, requireOpportunityFlag } from '../respond';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/opportunities/{slug} (SN-API-203). Public listing detail. A listing past its
 * expiry date returns state `expired` with no apply link, even before the expiry job runs.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  try {
    const off = await requireOpportunityFlag();
    if (off) return off;
    const limited = await enforceRateLimit(
      [{ namespace: 'opportunity-read', subject: clientAddress(request) }],
      OPPORTUNITY_READ_RULE,
    );
    if (limited) return limited;
    const { slug } = await params;
    const result = await getOpportunity(slug);
    const failure = opportunityRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value, { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}
