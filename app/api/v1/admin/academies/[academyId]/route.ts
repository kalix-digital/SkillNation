import { getActor } from '@/lib/auth/actor';
import { canWrite } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { updateAcademy } from '@/modules/admin';
import { isUuid } from '@/modules/learning';

export const dynamic = 'force-dynamic';

/** PATCH /api/v1/admin/academies/{id} (SN-API-130, SN-FS-ACA-001 F01). */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ academyId: string }> },
): Promise<Response> {
  const { academyId } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!canWrite(actor, 'academies')) return fail(403, 'forbidden', 'Staff access only.');

    if (!isUuid(academyId)) return fail(404, 'not_found', 'That academy does not exist.');

    const result = await updateAcademy(actor.id, academyId, body);
    if (!result.ok) {
      if (result.code === 'not_found') return fail(404, 'not_found', 'That academy does not exist.');
      if (result.code === 'conflict') {
        return fail(409, 'conflict', result.message ?? 'An academy with that name already exists.');
      }
      return fail(422, 'validation_failed', result.message ?? 'Please correct the request.');
    }

    return ok(result.value);
  } catch {
    return serverError();
  }
}
