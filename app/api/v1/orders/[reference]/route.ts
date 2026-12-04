import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { getOrder } from '@/modules/orders';
import { orderFailure } from '../failure';

export const dynamic = 'force-dynamic';

/** GET /api/v1/orders/{reference} (SN-API-032): one owned order, with its lazy expiry applied. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ reference: string }> },
): Promise<Response> {
  const { reference } = await params;

  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    const outcome = await getOrder(actor.id, reference);
    if (!outcome.ok) return orderFailure(outcome);

    return ok(outcome.order);
  } catch {
    return serverError();
  }
}
