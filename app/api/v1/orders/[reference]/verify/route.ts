import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { enforceRateLimit, PAYMENTS_RULE } from '@/lib/rate-limit';
import { verifyPayment } from '@/modules/orders';
import { orderFailure } from '../../failure';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/orders/{reference}/verify (SN-API-034, SN-FS-PAY-001 F07).
 *
 * The empty body is the point: a client's claim that it paid is never read, the provider is asked
 * server-side instead.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ reference: string }> },
): Promise<Response> {
  const { reference } = await params;

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    const limited = await enforceRateLimit(
      [{ namespace: 'payments', subject: actor.id }],
      PAYMENTS_RULE,
    );
    if (limited) return limited;

    const outcome = await verifyPayment(actor.id, reference);
    if (!outcome.ok) return orderFailure(outcome);

    return ok({
      reference: outcome.reference,
      state: outcome.state,
      providerStatus: outcome.providerStatus,
      amountMinor: outcome.amountMinor,
      currency: outcome.currency,
      method: outcome.method,
      paidAt: outcome.paidAt,
      settling: outcome.settling,
    });
  } catch {
    return serverError();
  }
}
