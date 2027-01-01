import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, serverError } from '@/lib/http/response';
import { quizFailureResponse } from '@/lib/quiz/failures';
import { getCourseQuiz, startAttempt } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/learn/{courseId}/quiz/attempts (SN-QZ-001 Phase 1): start or resume the course
 * quiz. Enrolment and the attempt limit are checked by the database.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ courseId: string }> },
): Promise<Response> {
  const { courseId } = await params;
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!actor.emailVerified) {
      return fail(403, 'email_verification_required', 'Verify your email address to take a quiz.');
    }

    const quiz = await getCourseQuiz(actor.id, courseId);
    if (!quiz) return fail(404, 'not_found', 'This course has no quiz open right now.');

    const client = request.headers.get('x-sn-client') === 'mobile' ? 'mobile' : 'web';
    const result = await startAttempt(actor.id, quiz.quizId, undefined, client);
    if (!result.ok) return quizFailureResponse(result);

    return Response.json({ data: { attemptId: result.value } }, { status: 201 });
  } catch {
    return serverError();
  }
}
