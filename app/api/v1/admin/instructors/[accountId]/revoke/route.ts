import { getActor } from '@/lib/auth/actor';
import { canRevokeInstructor } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { revokeInstructor } from '@/modules/instructor';

export const dynamic = 'force-dynamic';

/** POST /api/v1/admin/instructors/{accountId}/revoke (SN-FS-IM-F12). Reason is mandatory. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ accountId: string }> },
): Promise<Response> {
  const { accountId } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'invalid_json', 'The request body is not valid JSON.');
  }

  try {
    if (!isSameOrigin(request)) return fail(403, 'forbidden', 'Request blocked.');

    const actor = await getActor(request);
    if (!canRevokeInstructor(actor)) {
      return fail(403, 'forbidden', 'Only an administrator can revoke an instructor.');
    }

    const outcome = await revokeInstructor(actor.id, accountId, body);
    if (!outcome.ok) {
      switch (outcome.code) {
        case 'validation_failed':
          return fail(422, 'validation_failed', outcome.message, outcome.fields);
        case 'not_found':
          return fail(404, 'not_found', outcome.message);
        case 'invalid_state':
          return fail(409, 'invalid_state', outcome.message);
        case 'forbidden':
          return fail(403, 'forbidden', outcome.message);
        case 'unauthenticated':
          return fail(401, 'unauthenticated', outcome.message);
      }
    }

    return ok({ status: 'revoked', coursesUnlisted: outcome.coursesUnlisted });
  } catch {
    return serverError();
  }
}
