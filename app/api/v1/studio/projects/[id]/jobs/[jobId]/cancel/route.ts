import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, STUDIO_WRITE_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { cancelStudioJob } from '@/modules/studio';
import { requireStudioUser, studioRouteFailure } from '../../../../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string; jobId: string }> };

/**
 * POST /api/v1/studio/projects/{id}/jobs/{jobId}/cancel (SN-API-179). Cancels a queued, dispatched
 * or running job and releases the credit hold in full; a finished job is returned unchanged.
 */
export async function POST(request: Request, { params }: Params): Promise<Response> {
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const auth = await requireStudioUser(request);
    if ('response' in auth) return auth.response;
    const limited = await enforceRateLimit(
      [{ namespace: 'studio-write', subject: auth.actor.id }],
      STUDIO_WRITE_RULE,
    );
    if (limited) return limited;
    const { id, jobId } = await params;
    const result = await cancelStudioJob(auth.actor.id, id, jobId);
    const failure = studioRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
