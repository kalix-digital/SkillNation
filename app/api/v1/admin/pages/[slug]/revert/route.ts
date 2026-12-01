import { getActor } from '@/lib/auth/actor';
import { canWrite } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, failFor, ok, serverError } from '@/lib/http/response';
import { revertPage } from '@/modules/cms';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/admin/pages/{slug}/revert (SN-API-117). Republishing an old version appends it as a
 * new one, so the history keeps every save and the live page always has a matching version (D4).
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!canWrite(actor, 'pages')) return fail(403, 'forbidden', 'Staff access only.');

    const result = await revertPage(actor.id, slug, body);
    if (!result.ok) return failFor(result);

    return ok(result.value);
  } catch {
    return serverError();
  }
}
