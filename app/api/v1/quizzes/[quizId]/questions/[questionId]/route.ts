import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { canAuthorCourses } from '@/lib/instructor/guard';
import { quizFailureResponse } from '@/lib/quiz/failures';
import { deleteQuestion, saveQuestion } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

/** PATCH /api/v1/quizzes/{quizId}/questions/{questionId} (SN-QZ-001 Phase 1): update a question. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ quizId: string; questionId: string }> },
): Promise<Response> {
  const { quizId, questionId } = await params;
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

    const input = { ...((body ?? {}) as Record<string, unknown>), questionId };
    const result = await saveQuestion(actor.id, quizId, input);
    if (!result.ok) return quizFailureResponse(result);
    return ok(result.value);
  } catch {
    return serverError();
  }
}

/** DELETE /api/v1/quizzes/{quizId}/questions/{questionId} (SN-QZ-001 Phase 1). */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ quizId: string; questionId: string }> },
): Promise<Response> {
  const { quizId, questionId } = await params;
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!canAuthorCourses(actor)) {
      return fail(403, 'instructor_not_approved', 'Instructor access is not active for this account.');
    }

    // The quiz id is only part of the path; the database still checks ownership of the question.
    const result = await deleteQuestion(actor.id, questionId);
    if (!result.ok) return quizFailureResponse(result);
    return ok({ deleted: result.value, quizId });
  } catch {
    return serverError();
  }
}
