import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { quizFailureResponse } from '@/lib/quiz/failures';
import { verifyQuizCode } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

/** POST /api/v1/quiz-links/{token}/verify-code (SN-QZ-001 Phase 2 s6): check the access code. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  const { token } = await params;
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
    if (!actor.emailVerified) {
      return fail(403, 'email_verification_required', 'Verify your email address to take a quiz.');
    }

    const input = (body ?? {}) as Record<string, unknown>;
    const result = await verifyQuizCode(actor.id, token, input.code);
    if (!result.ok) return quizFailureResponse(result);
    return ok({ verified: result.value });
  } catch {
    return serverError();
  }
}
