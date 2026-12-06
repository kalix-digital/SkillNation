import type { BankAccount } from '../domain/withdrawals';
import {
  isWithdrawalRefusal,
  type WithdrawalRepository,
} from '../ports/withdrawal-repository';
import { postgresWithdrawalRepository } from '../adapters/postgres-withdrawal-repository';
import { failureFrom, type WithdrawalOutcome } from './failure';

/**
 * GET /api/v1/instructor/bank-accounts (SN-API-063).
 *
 * The owner-read policy returns the caller's own accounts; the adapter names its columns, so the
 * encrypted number never leaves the row (D9).
 */
export async function listMyBankAccounts(
  actorId: string,
  repository: WithdrawalRepository = postgresWithdrawalRepository,
): Promise<WithdrawalOutcome<BankAccount[]>> {
  const result = await repository.bankAccounts(actorId);
  if (isWithdrawalRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}
