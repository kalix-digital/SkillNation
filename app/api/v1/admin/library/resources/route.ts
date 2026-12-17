import { getActor } from '@/lib/auth/actor';
import { canAccess, canWrite } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { createLibraryResource, listAdminResources, readResourceRequest } from '@/modules/library';
import { libraryFailure } from '../respond';

export const dynamic = 'force-dynamic';

/** GET /api/v1/admin/library/resources (SN-API-135, SN-FS-LIB-001 F14). */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!canAccess(actor, 'library')) return fail(403, 'forbidden', 'Staff access only.');
    return ok(await listAdminResources(actor.id), { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}

/** POST /api/v1/admin/library/resources (SN-API-135, SN-FS-LIB-001 F03/F04/F15). */
export async function POST(request: Request): Promise<Response> {
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const actor = await getActor(request);
    if (!canWrite(actor, 'library')) return fail(403, 'forbidden', 'Content Manager access only.');

    const parsed = await readResourceRequest(request);
    if (!parsed) return fail(400, 'invalid_json', 'Send multipart form data or a JSON object.');

    const result = await createLibraryResource(actor.id, parsed.body, parsed.uploads);
    const failure = libraryFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
