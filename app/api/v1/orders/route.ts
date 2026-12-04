import { NextResponse } from 'next/server';
import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, serverError } from '@/lib/http/response';
import { enforceRateLimit, PAYMENTS_RULE } from '@/lib/rate-limit';
import { createOrder } from '@/modules/orders';
import { orderFailure } from './failure';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/orders (SN-API-030, SN-FS-PAY-001 F01).
 *
 * 201 for a new order and 200 for the existing live one, which is SN-ORD-001 §4.2's idempotency:
 * the same key answers with the same order instead of a conflict.
 */
export async function POST(request: Request): Promise<Response> {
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

    const outcome = await createOrder(actor.id, body);
    if (!outcome.ok) return orderFailure(outcome);

    return NextResponse.json({ data: outcome.order }, { status: outcome.reused ? 200 : 201 });
  } catch {
    return serverError();
  }
}
