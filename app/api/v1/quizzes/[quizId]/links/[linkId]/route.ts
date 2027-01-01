import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { canAuthorCourses } from '@/lib/instructor/guard';
import { quizFailureResponse } from '@/lib/quiz/failures';
import { revokeQuizLink, saveQuizLink } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

/** PATCH /api/v1/quizzes/{quizId}/links/{linkId} (SN-QZ-001 Phase 2): update one link. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ quizId: string; linkId: string }> },
): Promise<Response> {
  const { quizId, linkId } = await params;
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

    const input = { ...((body ?? {}) as Record<string, unknown>), linkId };
    const result = await saveQuizLink(actor.id, quizId, input);
    if (!result.ok) return quizFailureResponse(result);
    return ok(result.value);
  } catch {
    return serverError();
  }
}

/** DELETE /api/v1/quizzes/{quizId}/links/{linkId} (SN-QZ-001 Phase 2): revoke the link. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ quizId: string; linkId: string }> },
): Promise<Response> {
  const { quizId, linkId } = await params;

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!canAuthorCourses(actor)) {
      return fail(403, 'instructor_not_approved', 'Instructor access is not active for this account.');
    }

    // The database checks that the link belongs to a quiz this account may author.
    const result = await revokeQuizLink(actor.id, linkId);
    if (!result.ok) return quizFailureResponse(result);
    return ok({ revoked: result.value, quizId });
  } catch {
    return serverError();
  }
}
