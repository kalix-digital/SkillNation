import { getActor } from '@/lib/auth/actor';
import { canManageAi, canReadAiCredits } from '@/lib/admin/guard';
import { isSameOrigin } from '@/lib/http/origin';
import { fail, ok, serverError } from '@/lib/http/response';
import type { AiResult } from '@/modules/ai';
import {
  adjustAiCredits,
  issueAiPromotionalCredits,
  listAiCostDaily,
  listAiCreditAccounts,
  listAiCreditEntriesAdmin,
  listAiCreditSales,
  listAiNegativeMarginRuns,
  listAiPackages,
  listAiRateCard,
  listAiUsageCost,
  saveAiCreditPackage,
  setAiFxRate,
  setAiRateCard,
} from '@/modules/ai';
import { aiFailure } from '../respond';

export const dynamic = 'force-dynamic';

/**
 * GET/POST /api/v1/admin/ai/credits (SN-API-168, SN-FS-AIC-001 F11/F12).
 * GET: packages, rate card, all account balances, the credit ledger, package sales, provider
 * usage/cost rows and the daily cost, credit revenue and margin with negative-margin runs
 * (Administrator; Finance reads). POST: `action` is
 * `savePackage` | `rateCard` | `fxRate` | `promotional` | `adjustment` (Administrator only).
 * There is no cash-out or transfer action.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const actor = await getActor(request);
    if (!canReadAiCredits(actor)) return fail(403, 'forbidden', 'Finance or Administrator access only.');
    const [packages, rateCard, accounts, entries, sales, usage, costDaily, negativeMarginRuns] =
      await Promise.all([
        listAiPackages(actor.id),
        listAiRateCard(actor.id),
        listAiCreditAccounts(actor.id),
        listAiCreditEntriesAdmin(actor.id),
        listAiCreditSales(actor.id),
        listAiUsageCost(actor.id),
        listAiCostDaily(actor.id),
        listAiNegativeMarginRuns(actor.id),
      ]);
    return ok(
      { packages, rateCard, accounts, entries, sales, usage, costDaily, negativeMarginRuns },
      { nextCursor: null, hasMore: false },
    );
  } catch {
    return serverError();
  }
}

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
    if (!canManageAi(actor)) return fail(403, 'forbidden', 'Administrator access only.');
    const input = (body ?? {}) as Record<string, unknown>;
    const action = typeof input.action === 'string' ? input.action : '';
    let result: AiResult<unknown>;
    switch (action) {
      case 'savePackage':
        result = await saveAiCreditPackage(actor.id, input);
        break;
      case 'rateCard':
        result = await setAiRateCard(actor.id, input);
        break;
      case 'fxRate':
        result = await setAiFxRate(actor.id, input);
        break;
      case 'promotional':
        result = await issueAiPromotionalCredits(actor.id, input);
        break;
      case 'adjustment':
        result = await adjustAiCredits(actor.id, input);
        break;
      default:
        return fail(422, 'validation_failed', 'Action is not valid.');
    }
    const failure = aiFailure(result);
    if (failure) return failure;
    if (!result.ok) return serverError();
    return Response.json({ data: result.value }, { status: 201 });
  } catch {
    return serverError();
  }
}
