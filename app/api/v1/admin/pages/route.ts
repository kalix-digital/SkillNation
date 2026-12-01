import { getActor } from '@/lib/auth/actor';
import { canAccess } from '@/lib/admin/guard';
import { fail, failFor, ok, serverError } from '@/lib/http/response';
import { listPages } from '@/modules/cms';

export const dynamic = 'force-dynamic';

/** GET /api/v1/admin/pages (SN-API-115, SN-SPC-001 s5.6). Administrator and Course Manager only. */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!canAccess(actor, 'pages')) return fail(403, 'forbidden', 'Staff access only.');

    const result = await listPages(actor.id);
    if (!result.ok) return failFor(result);

    return ok(result.value, { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}
