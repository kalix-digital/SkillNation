import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { getQuizLinkForStudent } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/quiz-links/{token} (SN-QZ-001 Phase 2 s5-s6): the link's quiz, timing window, access
 * gates and the caller's own attempt summary. A signed-in account is required; unknown, revoked or
 * unpublished links answer `null`.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  const { token } = await params;
  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    const link = await getQuizLinkForStudent(actor.id, token);
    return ok({ link });
  } catch {
    return serverError();
  }
}
