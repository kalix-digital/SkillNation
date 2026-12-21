import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, STUDIO_READ_RULE, STUDIO_WRITE_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { deleteStudioProject, getStudioProject, renameStudioProject } from '@/modules/studio';
import { requireStudioUser, studioRouteFailure } from '../../respond';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

/** GET /api/v1/studio/projects/{id} (SN-API-172). Read an owned project with its current version. */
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
    const result = await getStudioProject(auth.actor.id, id);
    const failure = studioRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}

/** PATCH /api/v1/studio/projects/{id} (SN-API-172). Rename an owned project. */
export async function PATCH(request: Request, { params }: Params): Promise<Response> {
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
    const result = await renameStudioProject(auth.actor.id, id, body);
    const failure = studioRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value);
  } catch {
    return serverError();
  }
}

/** DELETE /api/v1/studio/projects/{id} (SN-API-172). Soft-delete an owned project. */
export async function DELETE(request: Request, { params }: Params): Promise<Response> {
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
    const result = await deleteStudioProject(auth.actor.id, id);
    const failure = studioRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok({ deleted: true });
  } catch {
    return serverError();
  }
}
