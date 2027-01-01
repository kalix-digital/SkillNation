import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { quizFailureResponse } from '@/lib/quiz/failures';
import { saveAnswer } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/quiz-attempts/{attemptId}/answer (SN-QZ-001 Phase 1): save one answer while the
 * attempt is in progress. The body is `{ questionId, answer }`.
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

    const input = (body ?? {}) as Record<string, unknown>;
    const questionId = typeof input.questionId === 'string' ? input.questionId : '';
    const result = await saveAnswer(actor.id, attemptId, questionId, input.answer);
    if (!result.ok) return quizFailureResponse(result);
    return ok({ saved: result.value });
  } catch {
    return serverError();
  }
}
