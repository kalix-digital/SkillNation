import { NextResponse } from 'next/server';
import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, serverError } from '@/lib/http/response';
import { quizFailureResponse } from '@/lib/quiz/failures';
import { createQuizOrder } from '@/modules/orders';
import { getQuizLinkForStudent } from '@/modules/quiz';
import { orderFailure } from '../../../orders/failure';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/quiz-links/{token}/order (SN-QZ-001 Phase 2 s6): start the existing checkout flow
 * for a paid link. The order snapshots the link price and commission in the database.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  const { token } = await params;
  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!actor.emailVerified) {
      return fail(403, 'email_verification_required', 'Verify your email address to take a quiz.');
    }

    const link = await getQuizLinkForStudent(actor.id, token);
    if (!link) return fail(404, 'not_found', 'That quiz link was not found.');
    if (!link.paymentRequired) {
      return quizFailureResponse({ code: 'invalid_input', message: 'This quiz link is free.' });
    }

    const input = (body ?? {}) as Record<string, unknown>;
    const outcome = await createQuizOrder(actor.id, {
      linkId: link.linkId,
      idempotencyKey: input.idempotencyKey,
    });
    if (!outcome.ok) return orderFailure(outcome);

    return NextResponse.json({ data: outcome.order }, { status: outcome.reused ? 200 : 201 });
  } catch {
    return serverError();
  }
}
