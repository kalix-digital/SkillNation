import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { cancelAiRun } from '@/modules/ai';
import { aiRouteFailure, requireAiUser } from '../../../respond';

export const dynamic = 'force-dynamic';

/** POST /api/v1/ai/runs/{id}/cancel (SN-API-157). Stop an active run; release the unused hold. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const auth = await requireAiUser(request);
    if ('response' in auth) return auth.response;
    const { id } = await params;
    const result = await cancelAiRun(auth.actor.id, id);
    const failure = aiRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
