import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, STUDIO_READ_RULE, STUDIO_WRITE_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { getStudioVersion, listStudioVersions, restoreStudioVersion, saveStudioVersion } from '@/modules/studio';
import { requireStudioUser, studioRouteFailure } from '../../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

/**
 * GET /api/v1/studio/projects/{id}/versions (SN-API-173). Own immutable version history.
 * `?versionId=...` returns one version with its document for the before/after compare view.
 */
export async function GET(request: Request, { params }: Params): Promise<Response> {
  try {
    const auth = await requireStudioUser(request);
    if ('response' in auth) return auth.response;
    const limited = await enforceRateLimit(
      [{ namespace: 'studio-read', subject: auth.actor.id }],
      STUDIO_READ_RULE,
    );
    if (limited) return limited;
    const { id } = await params;
    const versionId = new URL(request.url).searchParams.get('versionId');
    const result = versionId
      ? await getStudioVersion(auth.actor.id, id, versionId)
      : await listStudioVersions(auth.actor.id, id);
    const failure = studioRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}

/**
 * POST /api/v1/studio/projects/{id}/versions (SN-API-173).
 * Body `{ document, note? }` saves a manual version; body `{ versionId, note? }` restores an older
 * version as a new version. Earlier versions are never changed.
 */
export async function POST(request: Request, { params }: Params): Promise<Response> {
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
    const input = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
    const result =
      typeof input.versionId === 'string'
        ? await restoreStudioVersion(auth.actor.id, id, body)
        : await saveStudioVersion(auth.actor.id, id, body);
    const failure = studioRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
