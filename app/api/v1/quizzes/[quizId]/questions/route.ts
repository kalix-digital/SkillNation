import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, serverError } from '@/lib/http/response';
import { canAuthorCourses } from '@/lib/instructor/guard';
import { quizFailureResponse } from '@/lib/quiz/failures';
import { saveQuestion } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

/** POST /api/v1/quizzes/{quizId}/questions (SN-QZ-001 Phase 1): add a question. */
export async function POST(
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

    const result = await saveQuestion(actor.id, quizId, (body ?? {}) as Record<string, unknown>);
    if (!result.ok) return quizFailureResponse(result);
    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
