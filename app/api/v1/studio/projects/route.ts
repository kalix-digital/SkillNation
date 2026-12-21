import { isSameOrigin } from '@/lib/http/origin';
import { enforceRateLimit, STUDIO_READ_RULE, STUDIO_WRITE_RULE } from '@/lib/rate-limit';
import { fail, ok, serverError } from '@/lib/http/response';
import { createStudioProject, listStudioProjects } from '@/modules/studio';
import { requireStudioUser, studioRouteFailure } from '../respond';

export const dynamic = 'force-dynamic';

/** GET /api/v1/studio/projects (SN-API-171). List own projects, cursor paginated, newest first. */
export async function GET(request: Request): Promise<Response> {
  try {
    const auth = await requireStudioUser(request);
    if ('response' in auth) return auth.response;
    const limited = await enforceRateLimit(
      [{ namespace: 'studio-read', subject: auth.actor.id }],
      STUDIO_READ_RULE,
    );
    if (limited) return limited;
    const url = new URL(request.url);
    const rawLimit = url.searchParams.get('limit');
    const limit = rawLimit === null ? 20 : Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      return fail(422, 'validation_failed', 'limit must be between 1 and 50.');
    }
    const result = await listStudioProjects(auth.actor.id, {
      limit,
      cursor: url.searchParams.get('cursor'),
    });
    const failure = studioRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return ok(result.value.items, { nextCursor: result.value.nextCursor, hasMore: result.value.hasMore });
  } catch {
    return serverError();
  }
}

/** POST /api/v1/studio/projects (SN-API-171). Create a project, or duplicate an owned one. */
export async function POST(request: Request): Promise<Response> {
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
    const result = await createStudioProject(auth.actor.id, body);
    const failure = studioRouteFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
