import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { enforceRateLimit, PAYMENTS_RULE } from '@/lib/rate-limit';
import { getSiteUrl } from '@/lib/site-url';
import { initialisePayment } from '@/modules/orders';
import { orderFailure } from '../../failure';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/orders/{reference}/pay (SN-API-031, SN-FS-PAY-001 F02/F03).
 *
 * Answers the provider's hosted checkout page and nothing else: the client never learns a secret and
 * never chooses an amount.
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

    const outcome = await initialisePayment(actor.id, reference, {
      email: actor.email,
      siteUrl: getSiteUrl(),
    });
    if (!outcome.ok) return orderFailure(outcome);

    return ok({
      reference: outcome.reference,
      checkoutUrl: outcome.checkoutUrl,
      amountMinor: outcome.amountMinor,
      currency: outcome.currency,
      state: outcome.state,
      expiresAt: outcome.expiresAt,
    });
  } catch {
    return serverError();
  }
}
