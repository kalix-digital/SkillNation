import { getActor } from '@/lib/auth/actor';
import { canManageAi } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { listAiModels, saveAiModel, setAiModelEnabled } from '@/modules/ai';
import { aiFailure } from '../respond';

export const dynamic = 'force-dynamic';

/** GET /api/v1/admin/ai/models (SN-API-165, SN-FS-AI-001 F14). */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!canManageAi(actor)) return fail(403, 'forbidden', 'Administrator access only.');
    return ok(await listAiModels(actor.id), { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}

/** POST /api/v1/admin/ai/models — add or edit a model role with audit. */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const actor = await getActor(request);
    if (!canManageAi(actor)) return fail(403, 'forbidden', 'Administrator access only.');
    const result = await saveAiModel(actor.id, body);
    const failure = aiFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}

/** PATCH /api/v1/admin/ai/models — enable or disable a model role. */
export async function PATCH(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const actor = await getActor(request);
    if (!canManageAi(actor)) return fail(403, 'forbidden', 'Administrator access only.');
    const input = (body ?? {}) as Record<string, unknown>;
    const id = typeof input.id === 'string' ? input.id : '';
    if (!id) return fail(422, 'validation_failed', 'A model id is required.');
    const result = await setAiModelEnabled(actor.id, id, input.enabled);
    const failure = aiFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
