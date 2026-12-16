import { getActor } from '@/lib/auth/actor';
import { canWrite } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { reorderAcademies } from '@/modules/admin';

export const dynamic = 'force-dynamic';

/** POST /api/v1/admin/academies/reorder (SN-API-131, SN-FS-ACA-001 F01). */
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
    if (!canWrite(actor, 'academies')) return fail(403, 'forbidden', 'Staff access only.');

    const result = await reorderAcademies(actor.id, body);
    if (!result.ok) {
      if (result.code === 'not_found') return fail(404, 'not_found', 'An academy in the list does not exist.');
      return fail(422, 'validation_failed', result.message ?? 'Please send every academy once.');
    }

    return ok(result.value);
  } catch {
    return serverError();
  }
}
