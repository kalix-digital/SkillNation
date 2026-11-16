import { getActor } from '@/lib/auth/actor';
import { canAccess } from '@/lib/admin/guard';
import { fail, ok, serverError } from '@/lib/http/response';
import { listAudit } from '@/modules/admin';

export const dynamic = 'force-dynamic';

/** GET /api/v1/admin/audit-log (SN-API-110, SN-FS-ADM-F70). */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;

  try {
    const actor = await getActor(request);
    if (!canAccess(actor, 'audit')) return fail(403, 'forbidden', 'Staff access only.');

    const entries = await listAudit(actor.id, {
      action: params.get('action'),
      targetType: params.get('targetType'),
      limit: params.get('limit'),
    });

    return ok(entries, { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}
