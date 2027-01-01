import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, serverError } from '@/lib/http/response';
import { canAuthorCourses } from '@/lib/instructor/guard';
import { quizFailureResponse } from '@/lib/quiz/failures';
import { saveQuiz } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/quizzes (SN-QZ-001 Phase 1): create or update the course quiz. The body carries
 * the quiz settings; `quizId` updates an existing quiz, otherwise `courseId` selects the course.
 * The database checks course ownership.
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
    if (!canAuthorCourses(actor)) {
      return fail(403, 'instructor_not_approved', 'Instructor access is not active for this account.');
    }

    const input = (body ?? {}) as Record<string, unknown>;
    const result = await saveQuiz(actor.id, input);
    if (!result.ok) return quizFailureResponse(result);

    const created = input.quizId === undefined || input.quizId === null || input.quizId === '';
    return Response.json({ data: result.value }, { status: created ? 201 : 200 });
  } catch {
    return serverError();
  }
}
