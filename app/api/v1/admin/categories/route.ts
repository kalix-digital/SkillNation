import { getActor } from '@/lib/auth/actor';
import { canAccess, canWrite } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { createCategory, listCategories } from '@/modules/admin';

export const dynamic = 'force-dynamic';

/** GET /api/v1/admin/categories (SN-API-106). */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!canAccess(actor, 'categories')) return fail(403, 'forbidden', 'Staff access only.');

    return ok(await listCategories(actor.id), { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}

/** POST /api/v1/admin/categories (SN-API-106). */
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
    if (!canWrite(actor, 'categories')) return fail(403, 'forbidden', 'Staff access only.');

    const result = await createCategory(actor.id, body);
    if (!result.ok) {
      return result.code === 'conflict'
        ? fail(409, 'conflict', result.message ?? 'That category already exists.')
        : fail(422, 'validation_failed', result.message ?? 'Please correct the request.');
    }

    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
