import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { aiEnabled } from '@/lib/settings';
import { getMyAiCredits } from '@/modules/ai';

export const dynamic = 'force-dynamic';

/** GET /api/v1/ai/credits (SN-API-161). Own balance, live lots with expiry and active holds. */
export async function GET(request: Request): Promise<Response> {
  try {
    if (!(await aiEnabled())) return fail(404, 'not_found', 'Not available.');
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!actor.emailVerified) {
      return fail(403, 'email_verification_required', 'Verify your email before using AI.');
    }
    return ok(await getMyAiCredits(actor.id));
  } catch {
    return serverError();
  }
}
