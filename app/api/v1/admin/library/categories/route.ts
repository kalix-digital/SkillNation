import { getActor } from '@/lib/auth/actor';
import { canAccess, canWrite } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { createLibraryCategory, listAdminCategories } from '@/modules/library';
import { libraryFailure } from '../respond';

export const dynamic = 'force-dynamic';

/** GET /api/v1/admin/library/categories (SN-API-134, SN-FS-LIB-001 F01). */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!canAccess(actor, 'library')) return fail(403, 'forbidden', 'Staff access only.');
    return ok(await listAdminCategories(actor.id), { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}

/** POST /api/v1/admin/library/categories (SN-API-134, SN-FS-LIB-001 F01). */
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
    if (!canWrite(actor, 'library')) return fail(403, 'forbidden', 'Content Manager access only.');

    const result = await createLibraryCategory(actor.id, body);
    const failure = libraryFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
