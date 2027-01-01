import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { canAuthorCourses } from '@/lib/instructor/guard';
import { quizFailureResponse } from '@/lib/quiz/failures';
import { flagFaceMismatch } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/quiz-attempts/{attemptId}/flag-mismatch (SN-QZ-001 Phase 4 s8): the quiz author marks
 * a face mismatch after comparing the reference and capture photos. No automatic face-matching
 * provider is configured (SN-DEC-089), so this manual review flag is the mismatch record.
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
    if (!canAuthorCourses(actor)) {
      return fail(403, 'instructor_not_approved', 'Instructor access is not active for this account.');
    }

    const result = await flagFaceMismatch(actor.id, attemptId);
    if (!result.ok) return quizFailureResponse(result);
    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
