import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { canAuthorCourses } from '@/lib/instructor/guard';
import { quizFailureResponse } from '@/lib/quiz/failures';
import { getProctoringSummary } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/quizzes/{quizId}/proctoring (SN-QZ-001 Phase 4): the proctoring review for the quiz
 * author — per-attempt behaviour counts, risk flags, events and photo metadata.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ quizId: string }> },
): Promise<Response> {
  const { quizId } = await params;
  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!canAuthorCourses(actor)) {
      return fail(403, 'instructor_not_approved', 'Instructor access is not active for this account.');
    }
    const result = await getProctoringSummary(actor.id, quizId);
    if (!result.ok) return quizFailureResponse(result);
    return ok(result.value);
  } catch {
    return serverError();
  }
}
