import { getActor } from '@/lib/auth/actor';
import { canAccess, canWrite } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { createAcademy, listAcademies } from '@/modules/admin';

export const dynamic = 'force-dynamic';

/** GET /api/v1/admin/academies (SN-API-130, SN-FS-ACA-001 F10). */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!canAccess(actor, 'academies')) return fail(403, 'forbidden', 'Staff access only.');

    return ok(await listAcademies(actor.id), { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}

/** POST /api/v1/admin/academies (SN-API-130, SN-FS-ACA-001 F01). */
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

    const result = await createAcademy(actor.id, body);
    if (!result.ok) {
      if (result.code === 'conflict') {
        return fail(409, 'conflict', result.message ?? 'That academy already exists.');
      }
      return fail(422, 'validation_failed', result.message ?? 'Please correct the request.');
    }

    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
