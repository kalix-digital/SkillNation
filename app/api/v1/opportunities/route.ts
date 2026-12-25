import { clientAddress, enforceRateLimit, OPPORTUNITY_READ_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { listOpportunities } from '@/modules/opportunity';
import { opportunityRouteFailure, requireOpportunityFlag } from './respond';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/opportunities (SN-API-202). Public board of published, unexpired listings newest
 * first with filters for category, type, remote and closing-soon, real counts and the active
 * category list. No promoted or sponsored slots.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const off = await requireOpportunityFlag();
    if (off) return off;
    const limited = await enforceRateLimit(
      [{ namespace: 'opportunity-read', subject: clientAddress(request) }],
      OPPORTUNITY_READ_RULE,
    );
    if (limited) return limited;
    const url = new URL(request.url);
    const remoteRaw = url.searchParams.get('remote');
    let remote: boolean | null = null;
    if (remoteRaw === 'true') remote = true;
    else if (remoteRaw === 'false') remote = false;
    else if (remoteRaw !== null && remoteRaw !== '') {
      return fail(422, 'validation_failed', 'remote must be true or false.', { remote: 'Use true or false.' });
    }
    const limitRaw = url.searchParams.get('limit');
    const limit = limitRaw === null || limitRaw === '' ? null : Number(limitRaw);
    if (limit !== null && (!Number.isInteger(limit) || limit < 1 || limit > 50)) {
      return fail(422, 'validation_failed', 'limit must be between 1 and 50.', { limit: 'Use 1 to 50.' });
    }
    const result = await listOpportunities({
      category: url.searchParams.get('category'),
      type: url.searchParams.get('type'),
      remote,
      closingSoon: url.searchParams.get('closingSoon') === 'true',
      cursor: url.searchParams.get('cursor'),
      limit,
    });
    const failure = opportunityRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(
      {
        categories: result.value.categories,
        listings: result.value.listings,
        counts: result.value.counts,
      },
      { nextCursor: result.value.nextCursor, hasMore: result.value.hasMore },
    );
  } catch {
    return serverError();
  }
}
