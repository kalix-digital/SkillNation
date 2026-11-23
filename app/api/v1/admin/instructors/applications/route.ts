import { getActor } from '@/lib/auth/actor';
import { canDecide } from '@/lib/admin/guard';
import { fail, ok, serverError } from '@/lib/http/response';
import { listReviewQueue } from '@/modules/instructor';

export const dynamic = 'force-dynamic';

/** GET /api/v1/admin/instructors/applications (SN-API-102, SN-FS-IM-F04). */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;

  try {
    const actor = await getActor(request);
    if (!canDecide(actor)) return fail(403, 'forbidden', 'Staff access only.');

    const outcome = await listReviewQueue(actor.id, {
      state: params.get('state'),
      limit: params.get('limit'),
    });

    if (!outcome.ok) {
      return fail(422, 'validation_failed', 'Invalid query parameters.', {
        [outcome.field]: outcome.message,
      });
    }

    return ok({ applications: outcome.applications });
  } catch {
    return serverError();
  }
}
