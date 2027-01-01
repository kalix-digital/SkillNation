import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { canAuthorCourses } from '@/lib/instructor/guard';
import { quizFailureResponse } from '@/lib/quiz/failures';
import { deleteQuiz, getQuizAuthoring, saveQuiz } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

/** GET /api/v1/quizzes/{quizId} (SN-QZ-001 Phase 1): quiz with questions for its author. */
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
    const quiz = await getQuizAuthoring(actor.id, quizId);
    if (!quiz) return fail(404, 'not_found', 'That quiz was not found.');
    return ok(quiz);
  } catch {
    return serverError();
  }
}

/** DELETE /api/v1/quizzes/{quizId} (SN-QZ-001 s4): delete a quiz with no attempts yet. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ quizId: string }> },
): Promise<Response> {
  const { quizId } = await params;
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!canAuthorCourses(actor)) {
      return fail(403, 'instructor_not_approved', 'Instructor access is not active for this account.');
    }
    const result = await deleteQuiz(actor.id, quizId);
    if (!result.ok) return quizFailureResponse(result);
    return ok({ deleted: result.value });
  } catch {
    return serverError();
  }
}

/** PATCH /api/v1/quizzes/{quizId} (SN-QZ-001 Phase 1): update the quiz settings. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ quizId: string }> },
): Promise<Response> {
  const { quizId } = await params;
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

    const input = { ...((body ?? {}) as Record<string, unknown>), quizId };
    const result = await saveQuiz(actor.id, input);
    if (!result.ok) return quizFailureResponse(result);
    return ok(result.value);
  } catch {
    return serverError();
  }
}
