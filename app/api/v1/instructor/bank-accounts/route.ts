import { getActor } from '@/lib/auth/actor';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import { withdrawalFailure } from '@/lib/http/withdrawal-failure';
import { addBankAccount, listMyBankAccounts } from '@/modules/withdrawals';
import { bankAccountView } from '../withdrawals/view';

export const dynamic = 'force-dynamic';

/** GET /api/v1/instructor/bank-accounts (SN-API-063): the caller's saved accounts, number-free. */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!actor.instructorStatus) {
      return fail(403, 'instructor_not_approved', 'Instructor access is not active for this account.');
    }

    const outcome = await listMyBankAccounts(actor.id);
    if (!outcome.ok) return withdrawalFailure(outcome);

    return ok({ accounts: outcome.value.map(bankAccountView) });
  } catch {
    return serverError();
  }
}

/**
 * POST /api/v1/instructor/bank-accounts (SN-API-064).
 *
 * The account is stored unverified and its number encrypted with the server-only key; a missing key
 * is `503 bank_encryption_unavailable` rather than a plaintext write (D9). Finance verifies the
 * account in the withdrawal queue, where SN-BR-608's name check is the officer's judgement (D7).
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

    const outcome = await addBankAccount(actor.id, body);
    if (!outcome.ok) return withdrawalFailure(outcome);

    return ok({ account: bankAccountView(outcome.value) }, undefined, { status: 201 });
  } catch {
    return serverError();
  }
}
