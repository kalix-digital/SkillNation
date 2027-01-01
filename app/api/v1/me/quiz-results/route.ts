import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { quizFailureResponse } from '@/lib/quiz/failures';
import { listMyQuizResults } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

/** GET /api/v1/me/quiz-results (SN-QZ-001 Phase 1): the caller's submitted quiz attempts. */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    const result = await listMyQuizResults(actor.id);
    if (!result.ok) return quizFailureResponse(result);
    return ok({ results: result.value });
  } catch {
    return serverError();
  }
}
