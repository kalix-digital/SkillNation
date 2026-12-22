import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, STUDIO_WRITE_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { saveStudioRegions } from '@/modules/studio';
import { requireStudioUser, studioRouteFailure } from '../../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

/**
 * PUT /api/v1/studio/projects/{id}/regions (SN-API-180, SN-FS-STU-001 §4.3, F10/F11).
 * Body `{ regions: [{ elementId?, assetId?, class, shape, geometry, maskAssetId? }] }` saves the
 * Editable/Protected/Optional protection graph for an owned project. Element class rows attach
 * a class to one document layer; rect and polygon rows use normalised 0-1 coordinates. The
 * saved list replaces the project's previous regions and records the confirming owner.
 */
export async function PUT(request: Request, { params }: Params): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }
  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
    const auth = await requireStudioUser(request);
    if ('response' in auth) return auth.response;
    const limited = await enforceRateLimit(
      [{ namespace: 'studio-write', subject: auth.actor.id }],
      STUDIO_WRITE_RULE,
    );
    if (limited) return limited;
    const { id } = await params;
    const result = await saveStudioRegions(auth.actor.id, id, body);
    const failure = studioRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}
