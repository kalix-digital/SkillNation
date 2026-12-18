import { getActor } from '@/lib/auth/actor';
import { canManageAi } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { listAiPresets, saveAiPreset } from '@/modules/ai';
import { aiFailure } from '../respond';

export const dynamic = 'force-dynamic';

/** GET /api/v1/admin/ai/presets (SN-API-166, SN-FS-AI-001 F14). */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!canManageAi(actor)) return fail(403, 'forbidden', 'Administrator access only.');
    return ok(await listAiPresets(actor.id), { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}

/** POST /api/v1/admin/ai/presets — edit limits and enable or disable a preset. */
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
    const result = await saveAiPreset(actor.id, body);
    const failure = aiFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
