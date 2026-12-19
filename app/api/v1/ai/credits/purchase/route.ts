import { NextResponse } from 'next/server';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, serverError } from '@/lib/http/response';
import { enforceRateLimit, AI_PURCHASE_RULE } from '@/lib/rate-limit';
import { createCreditOrder } from '@/modules/orders';
import { orderFailure } from '../../../orders/failure';
import { requireAiUser } from '../../respond';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/ai/credits/purchase (SN-API-163, SN-FS-AIC-001 F02).
 *
 * Creates an NGN order for an active credit package through the existing checkout path. The body
 * carries `packageId` and an optional `idempotencyKey`; an amount, currency or credit count sent by
 * the client is ignored because the package row is snapshotted by the database function. 201 for a
 * new order, 200 when the same live key returns the existing one. There is no transfer or cash-out
 * action.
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
    const auth = await requireAiUser(request);
    if ('response' in auth) return auth.response;

    const limited = await enforceRateLimit(
      [{ namespace: 'ai-purchase', subject: auth.actor.id }],
      AI_PURCHASE_RULE,
    );
    if (limited) return limited;

    const outcome = await createCreditOrder(auth.actor.id, body);
    if (!outcome.ok) return orderFailure(outcome);

    return NextResponse.json({ data: outcome.order }, { status: outcome.reused ? 200 : 201 });
  } catch {
    return serverError();
  }
}
