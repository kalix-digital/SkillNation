import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { refundFailure } from '@/lib/http/refund-failure';
import { enforceRateLimit, PAYMENTS_RULE } from '@/lib/rate-limit';
import { requestRefund } from '@/modules/refunds';
import { refundView } from './view';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/orders/{reference}/refund-request (SN-API-036, SN-FS-PAY-001 F10).
 *
 * `401` without a session, `404` for a reference the caller may not read, `409` with §12's policy
 * reason, and `201` with the refund's state and the policy facts. No amount is read from the body:
 * the refund is the order's own paid figure (SN-BR-602).
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ reference: string }> },
): Promise<Response> {
  const { reference } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    const limited = await enforceRateLimit(
      [{ namespace: 'payments', subject: actor.id }],
      PAYMENTS_RULE,
    );
    if (limited) return limited;

    const outcome = await requestRefund(actor.id, reference, body);
    if (!outcome.ok) return refundFailure(outcome);

    return ok(refundView(outcome.value), undefined, { status: 201 });
  } catch {
    return serverError();
  }
}
