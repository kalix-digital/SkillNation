import { getActor } from '@/lib/auth/actor';
import { canAccess } from '@/lib/admin/guard';
import { fail, ok, serverError } from '@/lib/http/response';
import { listUsers } from '@/modules/admin';

export const dynamic = 'force-dynamic';

/** GET /api/v1/admin/users (SN-API-100). */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;

  try {
    const actor = await getActor(request);
    if (!canAccess(actor, 'users')) return fail(403, 'forbidden', 'Staff access only.');

    const result = await listUsers(actor.id, { search: params.get('search'), limit: params.get('limit') });
    if (!result.ok) {
      return fail(422, 'validation_failed', 'Invalid query parameters.', {
        [result.field]: result.message,
      });
    }
    return ok(result.users, { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}
