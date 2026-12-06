import type { WithdrawalState } from '../domain/withdrawals';
import {
  isWithdrawalRefusal,
  type WithdrawalRepository,
} from '../ports/withdrawal-repository';
import { postgresWithdrawalRepository } from '../adapters/postgres-withdrawal-repository';
import { failure, failureFrom, type WithdrawalOutcome } from './failure';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type DecisionInput = { approve: boolean; reason: string | null };

/**
 * POST /api/v1/admin/withdrawals/{id}/decision (SN-API-108, F33).
 *
 * A rejection without a reason never reaches the database: the function refuses it too
 * (`422 reason_required`), and refusing it here keeps the console's message next to its field. A
 * decision is recorded once — a second one is `409 already_decided`, never an overwrite (D8).
 */
export async function decideWithdrawal(
  actorId: string,
  withdrawalId: string,
  body: unknown,
  repository: WithdrawalRepository = postgresWithdrawalRepository,
): Promise<WithdrawalOutcome<{ id: string; state: WithdrawalState }>> {
  if (!UUID.test(withdrawalId)) {
    return failure('validation_failed', {
      message: 'Choose a withdrawal.',
      fields: { id: 'Choose a withdrawal.' },
    });
  }

  if (typeof body !== 'object' || body === null) {
    return failure('validation_failed', { message: 'Send a JSON object.', fields: { body: 'Send a JSON object.' } });
  }

  const input = body as Record<string, unknown>;
  if (typeof input.approve !== 'boolean') {
    return failure('validation_failed', {
      message: 'Send approve: true or false.',
      fields: { approve: 'Send approve: true or false.' },
    });
  }

  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  if (reason.length > 500) {
    return failure('validation_failed', {
      message: 'Keep the reason under 500 characters.',
      fields: { reason: 'Keep the reason under 500 characters.' },
    });
  }

  if (!input.approve && reason === '') {
    return failure('reason_required', { fields: { reason: 'Give a reason.' } });
  }

  const result = await repository.decide(
    actorId,
    withdrawalId,
    input.approve,
    reason === '' ? null : reason,
  );
  if (isWithdrawalRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}
