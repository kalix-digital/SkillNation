import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { withdrawalFailure } from '@/lib/http/withdrawal-failure';
import { listMyWithdrawals, requestWithdrawal } from '@/modules/withdrawals';
import { withdrawalView } from './view';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/instructor/withdrawals?cursor=&limit= (SN-API-062).
 *
 * The caller's own requests, newest first, keyed by the withdrawal's id. A revoked instructor still
 * reads, because the money owed is still theirs (P11-3 D8); only an account with no instructor
 * profile at all is refused.
 */
export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;

  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!actor.instructorStatus) {
      return fail(403, 'instructor_not_approved', 'Instructor access is not active for this account.');
    }

    const rawLimit = params.get('limit');
    const outcome = await listMyWithdrawals(actor.id, {
      limit: rawLimit === null || rawLimit.trim() === '' ? null : Number(rawLimit),
      cursor: params.get('cursor'),
    });
    if (!outcome.ok) return withdrawalFailure(outcome);

    const { withdrawals, nextCursor } = outcome.value;
    return ok(withdrawals.map(withdrawalView), {
      nextCursor,
      hasMore: nextCursor !== null,
    });
  } catch {
    return serverError();
  }
}

/**
 * POST /api/v1/instructor/withdrawals (SN-API-061, F30/F31).
 *
 * `201` with the row the request created. The amount is never trusted: the guarded function
 * re-derives the ceiling under a lock, so a request can only be refused or too small to matter
 * (D3, SN-BR-602).
 */
export async function POST(request: Request): Promise<Response> {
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
    if (!actor.instructorStatus) {
      return fail(403, 'instructor_not_approved', 'Instructor access is not active for this account.');
    }

    const outcome = await requestWithdrawal(actor.id, body);
    if (!outcome.ok) return withdrawalFailure(outcome);

    return ok(withdrawalView(outcome.value), undefined, { status: 201 });
  } catch {
    return serverError();
  }
}
