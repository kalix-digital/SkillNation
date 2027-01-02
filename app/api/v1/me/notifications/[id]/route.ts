import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError } from '@/lib/http/response';
import { getMyNotification } from '@/modules/notifications';

export const dynamic = 'force-dynamic';

/** GET /api/v1/me/notifications/:id — one in-app notification for the signed-in learner. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');

    const { id } = await params;
    const item = await getMyNotification(actor.id, id);
    if (!item) return fail(404, 'not_found', 'Notification not found.');

    return ok({ notification: item });
  } catch {
    return serverError();
  }
}
