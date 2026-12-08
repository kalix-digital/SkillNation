import { canFinanceLedger } from '@/lib/admin/guard';
import { getActor } from '@/lib/auth/actor';
import { fail, ok, serverError, type ApiErrorCode } from '@/lib/http/response';
import { getLedgerSummary } from '@/modules/reconciliation';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/admin/ledger/summary?from=&to=&currency= (SN-API-109, SN-FS-PAY-001 F27, §13).
 *
 * The period's totals, the references that disagree with them and the snapshots the job recorded, for
 * `finance` and `super_admin` (P11-7 D3) — the same pair the guarded reads check, so the route refuses
 * before the database has to. `401` without a session, `403` for any other staff account, `422` for a
 * period or currency the report cannot read.
 *
 * This is the only P11 surface that is a route rather than a server action: SN-API-001 §3.9 names it,
 * unlike P11-5's and P11-6's console writes.
 */

function statusFor(code: string): { status: number; code: ApiErrorCode } {
  switch (code) {
    case 'unauthenticated':
      return { status: 401, code: 'unauthenticated' };
    case 'forbidden':
      return { status: 403, code: 'forbidden' };
    case 'invalid_period':
      return { status: 422, code: 'invalid_period' };
    case 'invalid_currency':
      return { status: 422, code: 'invalid_currency' };
    default:
      return { status: 422, code: 'validation_failed' };
  }
}

export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!canFinanceLedger(actor)) {
      return fail(403, 'forbidden', 'This report is for finance only.');
    }

    const params = new URL(request.url).searchParams;
    const outcome = await getLedgerSummary(actor.id, {
      from: params.get('from') ?? undefined,
      to: params.get('to') ?? undefined,
      currency: params.get('currency') ?? undefined,
    });

    if (!outcome.ok) {
      const { status, code } = statusFor(outcome.code);
      return fail(status, code, outcome.message, outcome.fields ?? {});
    }

    return ok(outcome.value);
  } catch {
    return serverError();
  }
}
