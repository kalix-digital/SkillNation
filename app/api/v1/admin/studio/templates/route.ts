import { getActor } from '@/lib/auth/actor';
import { canManageStudio } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { listAdminStudioTemplates, saveAdminStudioTemplate } from '@/modules/studio';
import { adminStudioFailure } from '../respond';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/admin/studio/templates (SN-API-184). Administrator list of every template with its
 * document and status.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!canManageStudio(actor)) return fail(403, 'forbidden', 'Administrator access only.');
    const result = await listAdminStudioTemplates(actor.id);
    const failure = adminStudioFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value, { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}

/**
 * POST /api/v1/admin/studio/templates (SN-API-184). Create a template (draft or published).
 * Audited as `studio.template_saved`.
 */
export async function POST(request: Request): Promise<Response> {
  return save(request, 'create');
}

/**
 * PATCH /api/v1/admin/studio/templates (SN-API-184). Edit, publish, archive or reorder a template
 * by `id`; omitted fields keep their current values. Audited as `studio.template_saved`.
 */
export async function PATCH(request: Request): Promise<Response> {
  return save(request, 'edit');
}

async function save(request: Request, mode: 'create' | 'edit'): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const actor = await getActor(request);
    if (!canManageStudio(actor)) return fail(403, 'forbidden', 'Administrator access only.');
    const input = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
    if (mode === 'create' && typeof input.id === 'string' && input.id.trim() !== '') {
      return fail(422, 'validation_failed', 'Send a new template without an id.');
    }
    if (mode === 'edit' && (typeof input.id !== 'string' || input.id.trim() === '')) {
      return fail(422, 'validation_failed', 'id is required to edit a template.');
    }
    const result = await saveAdminStudioTemplate(actor.id, input);
    const failure = adminStudioFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return Response.json({ data: result.value }, { status: mode === 'create' ? 201 : 200 });
  } catch {
    return serverError();
  }
}
