import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { quizFailureResponse } from '@/lib/quiz/failures';
import { recordProctoringConsent } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/quiz-attempts/{attemptId}/proctoring-consent (SN-QZ-001 Phase 4 s8): the learner
 * agrees to proctoring. The attempt must be the caller's, in progress and proctored.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ attemptId: string }> },
): Promise<Response> {
  const { attemptId } = await params;
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!actor.emailVerified) {
      return fail(403, 'email_verification_required', 'Verify your email address to take a quiz.');
    }

    const result = await recordProctoringConsent(actor.id, attemptId);
    if (!result.ok) return quizFailureResponse(result);
    return ok({ consentAt: result.value });
  } catch {
    return serverError();
  }
}
