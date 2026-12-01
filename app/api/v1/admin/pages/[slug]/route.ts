import { getActor } from '@/lib/auth/actor';
import { canAccess, canWrite } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, failFor, ok, serverError } from '@/lib/http/response';
import { getPage, savePage } from '@/modules/cms';

export const dynamic = 'force-dynamic';

/** GET /api/v1/admin/pages/{slug} (SN-API-116): the page with its draft body. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug } = await params;

  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!canAccess(actor, 'pages')) return fail(403, 'forbidden', 'Staff access only.');

    const result = await getPage(actor.id, slug);
    if (!result.ok) return failFor(result);

    return ok(result.value);
  } catch {
    return serverError();
  }
}

/**
 * PUT /api/v1/admin/pages/{slug} (SN-API-116). `publish: true` saves and publishes in one
 * transition; without it the save is a draft, which the public cannot read (S7).
 */
export async function PUT(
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

    const result = await savePage(actor.id, slug, body);
    if (!result.ok) return failFor(result);

    return ok(result.value);
  } catch {
    return serverError();
  }
}
