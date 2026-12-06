import type { FinanceWithdrawal, WithdrawalState } from '../domain/withdrawals';
import {
  isWithdrawalRefusal,
  type WithdrawalRepository,
} from '../ports/withdrawal-repository';
import { postgresWithdrawalRepository } from '../adapters/postgres-withdrawal-repository';
import { failure, failureFrom, type WithdrawalOutcome } from './failure';

const STATES: WithdrawalState[] = ['requested', 'approved', 'rejected', 'paid', 'failed'];

export type FinanceQueueInput = { state: WithdrawalState | null; limit: number | null };

export function readQueueQuery(params: URLSearchParams): FinanceQueueInput {
  const rawState = (params.get('state') ?? '').trim();
  const rawLimit = (params.get('limit') ?? '').trim();
  return {
    state: STATES.includes(rawState as WithdrawalState) ? (rawState as WithdrawalState) : null,
    limit: rawLimit === '' ? null : Number(rawLimit),
  };
}

/**
 * GET /api/v1/admin/withdrawals (SN-API-107 / F32).
 *
 * The queue is the database's own read, which is guarded to the finance roles and derives each
 * instructor's available balance the same way their balance page does (D18). A state the enum does
 * not hold is refused rather than silently widened to "everything".
 */
export async function listFinanceWithdrawals(
  actorId: string,
  query: FinanceQueueInput,
  repository: WithdrawalRepository = postgresWithdrawalRepository,
): Promise<WithdrawalOutcome<FinanceWithdrawal[]>> {
  const limit = query.limit === null ? 50 : query.limit;
  if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
    return failure('validation_failed', {
      message: 'Use 1–200.',
      fields: { limit: 'Use 1–200.' },
    });
  }

  const rawState = query.state;
  if (rawState !== null && !STATES.includes(rawState)) {
    return failure('validation_failed', {
      message: 'Choose one of the withdrawal states.',
      fields: { state: 'Choose one of the withdrawal states.' },
    });
  }

  const result = await repository.financeQueue(actorId, { state: rawState, limit });
  if (isWithdrawalRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}
