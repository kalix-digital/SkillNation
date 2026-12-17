import { getActor } from '@/lib/auth/actor';
import { canAccess, canWrite } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import {
  getAdminBlogPost,
  readBlogRequest,
  rollbackBlogPost,
  setBlogPostStatus,
  updateBlogPost,
} from '@/modules/blog';
import { blogFailure } from '../respond';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handleWrite(request: Request, id: string): Promise<Response> {
  if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');
  const actor = await getActor(request);
  if (!canWrite(actor, 'blog')) return fail(403, 'forbidden', 'Content Manager or Administrator access only.');
  if (!UUID.test(id)) return fail(404, 'not_found', 'That blog post does not exist.');

  const parsed = await readBlogRequest(request);
  if (!parsed) return fail(400, 'invalid_json', 'Send multipart form data or a JSON object.');
  const body = parsed.body;

  if (typeof body.action === 'string' && body.action !== '') {
    if (body.action === 'preview') {
      const post = await getAdminBlogPost(actor.id, id);
      return post ? ok(post) : fail(404, 'not_found', 'That blog post does not exist.');
    }
    const result = await setBlogPostStatus(actor.id, id, body);
    const failure = blogFailure(result);
    if (failure) return failure;
    return ok(result.ok ? result.value : { id });
  }

  if (body.rollbackVersion !== undefined) {
    const result = await rollbackBlogPost(actor.id, id, { version: body.rollbackVersion });
    const failure = blogFailure(result);
    if (failure) return failure;
    return ok(result.ok ? result.value : { id });
  }

  const result = await updateBlogPost(actor.id, id, body, parsed.uploads);
  const failure = blogFailure(result);
  if (failure) return failure;
  return ok(result.ok ? result.value : { id });
}

/** GET /api/v1/admin/blog/{id} (read roles included). */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  try {
    const actor = await getActor(request);
    if (!canAccess(actor, 'blog')) return fail(403, 'forbidden', 'Staff access only.');
    if (!UUID.test(id)) return fail(404, 'not_found', 'That blog post does not exist.');
    const post = await getAdminBlogPost(actor.id, id);
    return post ? ok(post) : fail(404, 'not_found', 'That blog post does not exist.');
  } catch {
    return serverError();
  }
}

/** PATCH /api/v1/admin/blog/{id} (SN-API-139). Edit, publish, schedule, unpublish, archive, roll back. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  try {
    return await handleWrite(request, id);
  } catch {
    return serverError();
  }
}

/** POST /api/v1/admin/blog/{id} (SN-API-139). Same actions for clients that cannot send PATCH. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  try {
    return await handleWrite(request, id);
  } catch {
    return serverError();
  }
}
