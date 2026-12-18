import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, AI_READ_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { deleteAiConversation, getAiConversation, renameAiConversation } from '@/modules/ai';
import { aiRouteFailure, requireAiUser } from '../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

/** GET /api/v1/ai/conversations/{id} (SN-API-153). Own conversation with messages and run status. */
export async function GET(request: Request, { params }: Params): Promise<Response> {
  try {
    const auth = await requireAiUser(request);
    if ('response' in auth) return auth.response;
    const limited = await enforceRateLimit(
      [{ namespace: 'ai-read', subject: auth.actor.id }],
      AI_READ_RULE,
    );
    if (limited) return limited;
    const { id } = await params;
    const result = await getAiConversation(auth.actor.id, id);
    const failure = aiRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}

/** PATCH /api/v1/ai/conversations/{id} (SN-API-154). Rename own conversation. */
export async function PATCH(request: Request, { params }: Params): Promise<Response> {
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
    const result = await renameAiConversation(auth.actor.id, id, body);
    const failure = aiRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}

/** DELETE /api/v1/ai/conversations/{id} (SN-API-155). Delete own conversation and messages. */
export async function DELETE(request: Request, { params }: Params): Promise<Response> {
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const auth = await requireAiUser(request);
    if ('response' in auth) return auth.response;
    const { id } = await params;
    const result = await deleteAiConversation(auth.actor.id, id);
    const failure = aiRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok({ id: result.value.id, deleted: true });
  } catch {
    return serverError();
  }
}
