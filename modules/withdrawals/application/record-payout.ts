import {
  isWithdrawalRefusal,
  type WithdrawalRepository,
} from '../ports/withdrawal-repository';
import { postgresWithdrawalRepository } from '../adapters/postgres-withdrawal-repository';
import { failure, failureFrom, type WithdrawalFailure, type WithdrawalOutcome } from './failure';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readId(withdrawalId: string): WithdrawalFailure | null {
  if (!UUID.test(withdrawalId)) {
    return failure('validation_failed', {
      message: 'Choose a withdrawal.',
      fields: { id: 'Choose a withdrawal.' },
    });
  }
  return null;
}

/**
 * F34: records the transfer a finance officer made (D10, Q4). The payout is **recorded, not
 * initiated** — no provider call exists here — and the reference and method are the facts the
 * provider's own statement is reconciled against later (P11-7). Approved only: a `requested` row is
 * refused `403 approval_required` (SN-BR-609, S7).
 */
export async function recordWithdrawalPayout(
  actorId: string,
  withdrawalId: string,
  body: unknown,
  repository: WithdrawalRepository = postgresWithdrawalRepository,
): Promise<WithdrawalOutcome<{ id: string; entryId: string | null }>> {
  const invalid = readId(withdrawalId);
  if (invalid) return invalid;

  if (typeof body !== 'object' || body === null) {
    return failure('validation_failed', {
      message: 'Send a JSON object.',
      fields: { body: 'Send a JSON object.' },
    });
  }

  const input = body as Record<string, unknown>;
  const reference = typeof input.reference === 'string' ? input.reference.trim() : '';
  const method = typeof input.method === 'string' ? input.method.trim() : '';
  const fields: Record<string, string> = {};
  if (reference === '' || reference.length > 120) fields.reference = 'Send the provider reference.';
  if (method === '' || method.length > 40) fields.method = 'Send the payout method.';

  if (Object.keys(fields).length > 0) {
    return failure('validation_failed', { message: 'Please correct the request.', fields });
  }

  const result = await repository.recordPayout(actorId, withdrawalId, reference, method);
  if (isWithdrawalRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}

/**
 * F35: the transfer did not happen. No ledger entry is written, the reservation is released (so the
 * amount is available again) and the reason is stored and shown to the instructor.
 */
export async function failWithdrawalPayout(
  actorId: string,
  withdrawalId: string,
  body: unknown,
  repository: WithdrawalRepository = postgresWithdrawalRepository,
): Promise<WithdrawalOutcome<{ id: string; state: 'failed' }>> {
  const invalid = readId(withdrawalId);
  if (invalid) return invalid;

  const reason =
    typeof body === 'object' && body !== null && typeof (body as Record<string, unknown>).reason === 'string'
      ? ((body as Record<string, unknown>).reason as string).trim()
      : '';

  if (reason === '') {
    return failure('reason_required', { fields: { reason: 'Give a reason.' } });
  }
  if (reason.length > 500) {
    return failure('validation_failed', {
      message: 'Keep the reason under 500 characters.',
      fields: { reason: 'Keep the reason under 500 characters.' },
    });
  }

  const result = await repository.failPayout(actorId, withdrawalId, reason);
  if (isWithdrawalRefusal(result)) return failureFrom(result);
  return { ok: true, value: { id: result.id, state: 'failed' } };
}
