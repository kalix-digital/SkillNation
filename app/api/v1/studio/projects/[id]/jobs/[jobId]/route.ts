import { enforceRateLimit, STUDIO_READ_RULE } from '@/lib/rate-limit';
import { ok, serverError } from '@/lib/http/response';
import { getStudioJob } from '@/modules/studio';
import { requireStudioUser, studioRouteFailure } from '../../../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string; jobId: string }> };

/**
 * GET /api/v1/studio/projects/{id}/jobs/{jobId} (SN-API-178). Job status, quality report, credit
 * outcome and result version for the owning account only.
 */
export async function GET(request: Request, { params }: Params): Promise<Response> {
  try {
    const auth = await requireStudioUser(request);
    if ('response' in auth) return auth.response;
    const limited = await enforceRateLimit(
      [{ namespace: 'studio-read', subject: auth.actor.id }],
      STUDIO_READ_RULE,
    );
    if (limited) return limited;
    const { id, jobId } = await params;
    const result = await getStudioJob(auth.actor.id, id, jobId);
    const failure = studioRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
