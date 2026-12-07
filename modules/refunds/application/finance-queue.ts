import type { FinanceRefund, RefundState } from '../domain/refunds';
import {
  isRefundRefusal,
  type RefundRepository,
} from '../ports/refund-repository';
import { postgresRefundRepository } from '../adapters/postgres-refund-repository';
import { failure, failureFrom, type RefundOutcome } from './failure';

const STATES: RefundState[] = ['requested', 'approved', 'rejected', 'processed'];

export type FinanceQueueInput = { state: RefundState | null; limit: number | null };

export function readQueueQuery(params: URLSearchParams): FinanceQueueInput {
  const rawState = (params.get('state') ?? '').trim();
  const rawLimit = (params.get('limit') ?? '').trim();
  return {
    state: STATES.includes(rawState as RefundState) ? (rawState as RefundState) : null,
    limit: rawLimit === '' ? null : Number(rawLimit),
  };
}

/**
 * F10's finance queue: the guarded read `payments.finance_refunds`, finance roles only, newest
 * first, optionally one state, bounded at 1–200. A state the enum does not hold is refused rather
 * than silently widened to "everything".
 */
export async function listFinanceRefunds(
  actorId: string,
  query: FinanceQueueInput,
  repository: RefundRepository = postgresRefundRepository,
): Promise<RefundOutcome<FinanceRefund[]>> {
  const limit = query.limit === null ? 50 : query.limit;
  if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
    return failure('validation_failed', {
      message: 'Use 1–200.',
      fields: { limit: 'Use 1–200.' },
    });
  }

  if (query.state !== null && !STATES.includes(query.state)) {
    return failure('validation_failed', {
      message: 'Choose one of the refund states.',
      fields: { state: 'Choose one of the refund states.' },
    });
  }

  const result = await repository.financeQueue(actorId, { state: query.state, limit });
  if (isRefundRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}
