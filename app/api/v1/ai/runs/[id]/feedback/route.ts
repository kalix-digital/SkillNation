import { isSameOrigin } from '@/lib/http/origin';
import { fail, serverError } from '@/lib/http/response';
import { saveAiFeedback } from '@/modules/ai';
import { aiRouteFailure, requireAiUser } from '../../../respond';

export const dynamic = 'force-dynamic';

/** POST /api/v1/ai/runs/{id}/feedback (SN-API-158). Thumbs up or down with optional comment. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const auth = await requireAiUser(request);
    if ('response' in auth) return auth.response;
    const { id } = await params;
    const result = await saveAiFeedback(auth.actor.id, id, body);
    const failure = aiRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
