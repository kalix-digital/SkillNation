import { getActor } from '@/lib/auth/actor';
import { canWrite } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { isUuid } from '@/modules/learning';
import { setToolActive } from '@/modules/tools';

export const dynamic = 'force-dynamic';

/** POST /api/v1/admin/tools/{id}/active (SN-API-133, SN-FS-TOOLS-001 F09/F10/F11). */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ toolId: string }> },
): Promise<Response> {
  const { toolId } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!canWrite(actor, 'tools')) return fail(403, 'forbidden', 'Staff access only.');

    if (!isUuid(toolId)) return fail(404, 'not_found', 'That tool does not exist.');

    const result = await setToolActive(actor.id, toolId, body);
    if (!result.ok) {
      if (result.code === 'not_found') return fail(404, 'not_found', 'That tool does not exist.');
      return fail(422, 'validation_failed', result.message ?? 'Please correct the request.');
    }

    return ok(result.value);
  } catch {
    return serverError();
  }
}
