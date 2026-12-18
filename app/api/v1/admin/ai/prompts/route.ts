import { getActor } from '@/lib/auth/actor';
import { canManageAi } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import {
  archiveAiPromptVersion,
  createAiPrompt,
  listAiPrompts,
  publishAiPromptVersion,
  rollbackAiPrompt,
  saveAiPromptDraft,
} from '@/modules/ai';
import { aiFailure } from '../respond';

export const dynamic = 'force-dynamic';

/**
 * GET/POST /api/v1/admin/ai/prompts (SN-API-167, SN-FS-AI-001 F11).
 * POST body `action`: `create` | `draft` | `publish` | `archive` | `rollback`.
 * Prompt text is never returned by a public or learner route; this admin route requires ai.manage.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!canManageAi(actor)) return fail(403, 'forbidden', 'Administrator access only.');
    return ok(await listAiPrompts(actor.id), { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}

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
    const input = (body ?? {}) as Record<string, unknown>;
    const action = typeof input.action === 'string' ? input.action : '';
    let result;
    switch (action) {
      case 'create':
        result = await createAiPrompt(actor.id, input);
        break;
      case 'draft':
        result = await saveAiPromptDraft(
          actor.id,
          typeof input.promptId === 'string' ? input.promptId : '',
          input,
        );
        break;
      case 'publish':
        result = await publishAiPromptVersion(actor.id, typeof input.versionId === 'string' ? input.versionId : '');
        break;
      case 'archive':
        result = await archiveAiPromptVersion(actor.id, typeof input.versionId === 'string' ? input.versionId : '');
        break;
      case 'rollback':
        result = await rollbackAiPrompt(actor.id, input);
        break;
      default:
        return fail(422, 'validation_failed', 'Action must be create, draft, publish, archive or rollback.');
    }
    const failure = aiFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return Response.json({ data: result.value }, { status: action === 'create' ? 201 : 200 });
  } catch {
    return serverError();
  }
}
