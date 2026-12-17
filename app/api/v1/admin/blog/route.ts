import { getActor } from '@/lib/auth/actor';
import { canAccess, canWrite } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { createBlogPost, listAdminBlogPosts, readBlogRequest } from '@/modules/blog';
import { blogFailure } from './respond';

export const dynamic = 'force-dynamic';

/** GET /api/v1/admin/blog (SN-API-138, SN-FS-CH-001 F11). Staff read roles included. */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!canAccess(actor, 'blog')) return fail(403, 'forbidden', 'Staff access only.');
    return ok(await listAdminBlogPosts(actor.id), { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}

/** POST /api/v1/admin/blog (SN-API-138, SN-FS-CH-001 F02/F12). Create draft; blog.manage only. */
export async function POST(request: Request): Promise<Response> {
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const actor = await getActor(request);
    if (!canWrite(actor, 'blog')) return fail(403, 'forbidden', 'Content Manager or Administrator access only.');

    const parsed = await readBlogRequest(request);
    if (!parsed) return fail(400, 'invalid_json', 'Send multipart form data or a JSON object.');

    const result = await createBlogPost(actor.id, parsed.body, parsed.uploads);
    const failure = blogFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
