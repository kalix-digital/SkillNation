import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { getMyApplication } from '@/modules/instructor';

export const dynamic = 'force-dynamic';

/** GET /api/v1/instructor/applications/me (SN-API-041, SN-FS-IM-F03). */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    const outcome = await getMyApplication(actor.id);
    if (!outcome.ok) return fail(404, 'not_found', 'You have not applied to teach yet.');

    return ok(outcome.value);
  } catch {
    return serverError();
  }
}
