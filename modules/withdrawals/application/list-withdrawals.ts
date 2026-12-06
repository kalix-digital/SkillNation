import type { WithdrawalPage } from '../domain/withdrawals';
import {
  isWithdrawalRefusal,
  type WithdrawalRepository,
} from '../ports/withdrawal-repository';
import { postgresWithdrawalRepository } from '../adapters/postgres-withdrawal-repository';
import { failure, failureFrom, type WithdrawalOutcome } from './failure';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type WithdrawalQueryInput = { limit: number | null; cursor: string | null };

/**
 * GET /api/v1/instructor/withdrawals (SN-API-062).
 *
 * Newest first, keyed by the withdrawal's own id: a request is a row, so its id is a stable cursor
 * even when two rows share the instant. A page that comes back full hands its last id on as
 * `nextCursor`, the same shape the earnings statement uses.
 */
export async function listMyWithdrawals(
  actorId: string,
  query: WithdrawalQueryInput,
  repository: WithdrawalRepository = postgresWithdrawalRepository,
): Promise<WithdrawalOutcome<WithdrawalPage>> {
  const limit = query.limit === null ? 50 : query.limit;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return failure('validation_failed', { message: 'Use 1–100.', fields: { limit: 'Use 1–100.' } });
  }

  const raw = (query.cursor ?? '').trim();
  if (raw !== '' && !UUID.test(raw)) {
    return failure('validation_failed', {
      message: 'Use the cursor from the previous page.',
      fields: { cursor: 'Use the cursor from the previous page.' },
    });
  }

  const result = await repository.list(actorId, { limit, before: raw === '' ? null : raw });
  if (isWithdrawalRefusal(result)) return failureFrom(result);

  const nextCursor = result.length === limit ? (result[result.length - 1]?.id ?? null) : null;
  return { ok: true, value: { withdrawals: result, nextCursor } };
}
