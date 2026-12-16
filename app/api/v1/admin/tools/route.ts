import { getActor } from '@/lib/auth/actor';
import { canAccess } from '@/lib/admin/guard';
import { fail, ok, serverError } from '@/lib/http/response';
import { listAdminTools } from '@/modules/tools';

export const dynamic = 'force-dynamic';

/** GET /api/v1/admin/tools (SN-API-133, SN-FS-TOOLS-001 F09). */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!canAccess(actor, 'tools')) return fail(403, 'forbidden', 'Staff access only.');

    return ok(await listAdminTools(actor.id), { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}
