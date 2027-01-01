import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, serverError } from '@/lib/http/response';
import { quizFailureResponse } from '@/lib/quiz/failures';
import { startLinkAttempt } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/quiz-links/{token}/start (SN-QZ-001 Phase 2 s5-s6): start or resume a stand-alone
 * attempt. The database checks the window, access code, payment and attempt limits.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  const { token } = await params;
  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!actor.emailVerified) {
      return fail(403, 'email_verification_required', 'Verify your email address to take a quiz.');
    }

    const input = (body ?? {}) as Record<string, unknown>;
    const client = request.headers.get('x-sn-client') === 'mobile' ? 'mobile' : 'web';
    const result = await startLinkAttempt(actor.id, token, input.code, undefined, client);
    if (!result.ok) return quizFailureResponse(result);

    return Response.json({ data: { attemptId: result.value } }, { status: 201 });
  } catch {
    return serverError();
  }
}
