import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { listMyNotifications, markNotificationsRead } from '@/modules/notifications';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** GET /api/v1/me/notifications (SN-FS-OTH-001 s7: in-app records with read state). */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    const limitParam = Number(new URL(request.url).searchParams.get('limit') ?? '20');
    const limit = Number.isFinite(limitParam) ? Math.min(Math.max(Math.trunc(limitParam), 1), 50) : 20;

    const page = await listMyNotifications(actor.id, limit);
    return ok({ items: page.items, unreadCount: page.unreadCount });
  } catch {
    return serverError();
  }
}

/**
 * PATCH /api/v1/me/notifications — marks notifications read.
 *
 * `{ ids: [...] }` marks those records; an empty body marks all unread. Ownership is enforced by the
 * update policy, so a foreign id simply matches nothing.
 */
export async function PATCH(request: Request): Promise<Response> {
  let body: unknown = {};
  try {
    const text = await request.text();
    body = text.length > 0 ? JSON.parse(text) : {};
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  const raw = (body ?? {}) as { ids?: unknown };
  if (raw.ids !== undefined && (!Array.isArray(raw.ids) || raw.ids.some((id) => typeof id !== 'string' || !UUID.test(id)))) {
    return fail(422, 'validation_failed', 'Please correct the highlighted fields.', {
      ids: 'Send a list of notification ids.',
    });
  }

  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    const updated = await markNotificationsRead(actor.id, raw.ids === undefined ? null : (raw.ids as string[]));
    return ok({ updated });
  } catch {
    return serverError();
  }
}
