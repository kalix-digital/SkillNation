import { getActor } from '@/lib/auth/actor';
import { canReviewAiReports } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { listAiReports, reviewAiReport } from '@/modules/ai';
import { aiFailure } from '../respond';

export const dynamic = 'force-dynamic';

/** GET /api/v1/admin/ai/reports (SN-API-170, SN-FS-AI-001 F13). */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!canReviewAiReports(actor)) return fail(403, 'forbidden', 'Moderator or Administrator access only.');
    return ok(await listAiReports(actor.id), { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}

/** POST /api/v1/admin/ai/reports — mark a report reviewed, actioned or dismissed with a note. */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const actor = await getActor(request);
    if (!canReviewAiReports(actor)) return fail(403, 'forbidden', 'Moderator or Administrator access only.');
    const input = (body ?? {}) as Record<string, unknown>;
    const reportId = typeof input.reportId === 'string' ? input.reportId : '';
    if (!reportId) return fail(422, 'validation_failed', 'A report id is required.');
    const result = await reviewAiReport(actor.id, reportId, input);
    const failure = aiFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
