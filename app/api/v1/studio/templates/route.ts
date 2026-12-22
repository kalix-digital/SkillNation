import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, STUDIO_READ_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { studioEnabled } from '@/lib/settings';
import { getStudioTemplateDocument, listStudioTemplates } from '@/modules/studio';
import { requireStudioUser, studioRouteFailure } from '../respond';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/studio/templates (SN-API-183).
 *
 * Public while `feature_studio` is on: the published template list without documents. With
 * `?templateId=...` the caller must be a signed-in, active, email-verified account aged 18+ and
 * receives the template document; the database enforces the same rule.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    if (!(await studioEnabled())) return fail(404, 'not_found', 'Not available.');
    const templateId = new URL(request.url).searchParams.get('templateId');
    if (!templateId) {
      return ok(await listStudioTemplates());
    }
    const auth = await requireStudioUser(request);
    if ('response' in auth) return auth.response;
    const limited = await enforceRateLimit(
      [{ namespace: 'studio-read', subject: auth.actor.id }],
      STUDIO_READ_RULE,
    );
    if (limited) return limited;
    const result = await getStudioTemplateDocument(auth.actor.id, templateId);
    const failure = studioRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}

/** POST is not part of SN-API-183; template use goes through SN-API-171 with `templateId`. */
export async function POST(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
  return fail(405, 'validation_failed', 'Use POST /api/v1/studio/projects with templateId to use a template.');
}
