import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { listMyOrders } from '@/modules/orders';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/me/orders (SN-API-033, SN-FS-PAY-001 F11): the caller's purchase history, newest
 * first, with each order's status so the client can render the pending and failed states.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    return ok(await listMyOrders(actor.id));
  } catch {
    return serverError();
  }
}
