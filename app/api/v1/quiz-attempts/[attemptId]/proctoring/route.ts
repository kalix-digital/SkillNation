import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { getAttemptProctoring } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/quiz-attempts/{attemptId}/proctoring (SN-QZ-001 Phase 4): the proctoring state of the
 * caller's own attempt — enabled flag, consent time, reference photo state and record counts.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ attemptId: string }> },
): Promise<Response> {
  const { attemptId } = await params;
  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    const status = await getAttemptProctoring(actor.id, attemptId);
    if (!status) return fail(404, 'not_found', 'That attempt was not found.');
    return ok(status);
  } catch {
    return serverError();
  }
}
