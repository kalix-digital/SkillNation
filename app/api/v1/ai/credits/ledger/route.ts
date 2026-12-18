import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { aiEnabled } from '@/lib/settings';
import { listMyAiCreditEntries } from '@/modules/ai';

export const dynamic = 'force-dynamic';

/** GET /api/v1/ai/credits/ledger (SN-API-164). Own append-only credit entries, newest first. */
export async function GET(request: Request): Promise<Response> {
  try {
    if (!(await aiEnabled())) return fail(404, 'not_found', 'Not available.');
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!actor.emailVerified) {
      return fail(403, 'email_verification_required', 'Verify your email before using AI.');
    }
    const raw = new URL(request.url).searchParams.get('limit');
    const limit = raw === null ? 20 : Number(raw);
    if (!Number.isFinite(limit) || limit < 1 || limit > 100) {
      return fail(422, 'validation_failed', 'limit must be between 1 and 100.');
    }
    return ok(await listMyAiCreditEntries(actor.id, limit), { nextCursor: null, hasMore: false });
  } catch {
    return serverError();
  }
}
