import {
  isWithdrawalRefusal,
  type WithdrawalRepository,
} from '../ports/withdrawal-repository';
import { postgresWithdrawalRepository } from '../adapters/postgres-withdrawal-repository';
import { failureFrom, type WithdrawalOutcome } from './failure';

/**
 * SN-UIS-001 §7: the smallest withdrawal the request form states before the caller tries.
 *
 * It is the console's `min_withdrawal_minor` (D5), read through the guarded policy function rather
 * than a constant, so the form and the function that refuses a small request cannot disagree.
 */
export async function getWithdrawalPolicy(
  actorId: string,
  repository: WithdrawalRepository = postgresWithdrawalRepository,
): Promise<WithdrawalOutcome<number>> {
  const result = await repository.minimum(actorId);
  if (isWithdrawalRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}
