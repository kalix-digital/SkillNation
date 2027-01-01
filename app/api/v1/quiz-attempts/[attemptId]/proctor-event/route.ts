import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { quizFailureResponse } from '@/lib/quiz/failures';
import { recordProctorEvent } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/quiz-attempts/{attemptId}/proctor-event (SN-QZ-001 Phase 4 s4, s8): record one
 * behaviour or face event for the caller's in-progress proctored attempt. Body: `{ eventType, detail? }`.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ attemptId: string }> },
): Promise<Response> {
  const { attemptId } = await params;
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
    if (!actor.emailVerified) {
      return fail(403, 'email_verification_required', 'Verify your email address to take a quiz.');
    }

    const result = await recordProctorEvent(actor.id, attemptId, (body ?? {}) as Record<string, unknown>);
    if (!result.ok) return quizFailureResponse(result);
    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
