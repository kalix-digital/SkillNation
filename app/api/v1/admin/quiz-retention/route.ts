import { getActor } from '@/lib/auth/actor';
import { canAccess, canWrite } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { quizFailureResponse } from '@/lib/quiz/failures';
import { getQuizRetention, setQuizRetention } from '@/modules/quiz';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/admin/quiz-retention (SN-QZ-001 Phase 4 s9): the proctoring retention days.
 * Admin only.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!canAccess(actor, 'quiz_retention')) return fail(403, 'forbidden', 'Administrator access only.');
    const result = await getQuizRetention(actor.id);
    if (!result.ok) return quizFailureResponse(result);
    return ok(result.value);
  } catch {
    return serverError();
  }
}

/**
 * PATCH /api/v1/admin/quiz-retention (SN-QZ-001 Phase 4 s9): change the retention days (1–3650).
 * Body: `{ retentionDays }`. Admin write only.
 */
export async function PATCH(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const actor = await getActor(request);
    if (!canWrite(actor, 'quiz_retention')) return fail(403, 'forbidden', 'Administrator access only.');

    const input = (body ?? {}) as Record<string, unknown>;
    const result = await setQuizRetention(actor.id, input.retentionDays);
    if (!result.ok) return quizFailureResponse(result);
    return ok(result.value);
  } catch {
    return serverError();
  }
}
