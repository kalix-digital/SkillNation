import { fail, ok, serverError } from '@/lib/http/response';
import { clientAddress, enforceRateLimit, SEARCH_RULE } from '@/lib/rate-limit';
import { runUnifiedSearch } from '@/modules/search';

export const dynamic = 'force-dynamic';

/** GET /api/v1/search (SN-API-001 §3.10, SN-FS-CH-001 §5.2): public unified search, 30/min per IP. */
export async function GET(request: Request): Promise<Response> {
  const limited = await enforceRateLimit(
    [{ namespace: 'unified-search', subject: clientAddress(request) }],
    SEARCH_RULE,
  );
  if (limited) return limited;

  const params = new URL(request.url).searchParams;
  try {
    const outcome = await runUnifiedSearch({
      q: params.get('q'),
      type: params.get('type'),
      page: params.get('page'),
    });
    if (!outcome.ok) {
      return fail(422, 'validation_failed', outcome.message, { [outcome.field]: outcome.message });
    }
    return ok(outcome.value);
  } catch {
    return serverError();
  }
}
