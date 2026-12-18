import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { aiEnabled } from '@/lib/settings';
import { getMyAiUsage } from '@/modules/ai';

export const dynamic = 'force-dynamic';

/** GET /api/v1/ai/usage (SN-API-160). Own balance, daily usage and active run count. */
export async function GET(request: Request): Promise<Response> {
  try {
    if (!(await aiEnabled())) return fail(404, 'not_found', 'Not available.');
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!actor.emailVerified) {
      return fail(403, 'email_verification_required', 'Verify your email before using AI.');
    }
    return ok(await getMyAiUsage(actor.id));
  } catch {
    return serverError();
  }
}
