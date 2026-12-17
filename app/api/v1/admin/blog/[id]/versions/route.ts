import { getActor } from '@/lib/auth/actor';
import { canAccess } from '@/lib/admin/guard';
import { fail, ok, serverError } from '@/lib/http/response';
import { listBlogVersions } from '@/modules/blog';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** GET /api/v1/admin/blog/{id}/versions (SN-API-140, SN-FS-CH-001 F04/F12). */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  try {
    const actor = await getActor(request);
    if (!canAccess(actor, 'blog')) return fail(403, 'forbidden', 'Staff access only.');
    if (!UUID.test(id)) return fail(404, 'not_found', 'That blog post does not exist.');
    return ok(await listBlogVersions(actor.id, id), { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}
