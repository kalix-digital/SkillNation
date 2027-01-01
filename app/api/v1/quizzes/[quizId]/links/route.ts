import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { canAuthorCourses } from '@/lib/instructor/guard';
import { quizFailureResponse } from '@/lib/quiz/failures';
import { listQuizLinks, saveQuizLink } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

/** GET /api/v1/quizzes/{quizId}/links (SN-QZ-001 Phase 2): links for one stand-alone quiz. */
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
    const result = await listQuizLinks(actor.id, quizId);
    if (!result.ok) return quizFailureResponse(result);
    return ok({ links: result.value });
  } catch {
    return serverError();
  }
}

/** POST /api/v1/quizzes/{quizId}/links (SN-QZ-001 Phase 2): create or update one link. */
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

    const input = (body ?? {}) as Record<string, unknown>;
    const result = await saveQuizLink(actor.id, quizId, input);
    if (!result.ok) return quizFailureResponse(result);

    const created = input.linkId === undefined || input.linkId === null || input.linkId === '';
    return Response.json({ data: result.value }, { status: created ? 201 : 200 });
  } catch {
    return serverError();
  }
}
