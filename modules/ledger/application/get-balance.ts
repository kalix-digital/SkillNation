import type { InstructorBalance } from '../domain/ledger';
import type { LedgerRepository } from '../ports/ledger-repository';
import { isFailure, postgresLedgerRepository } from '../adapters/postgres-ledger-repository';

/**
 * GET /api/v1/instructor/balance (SN-API-060, SN-FS-PAY-001 F23).
 *
 * The database derives the figures and resolves the caller's own account from `auth.uid()`, so this
 * use case only translates the refusal. One entry per payable account: an instructor who has not
 * sold anything answers an empty list, because no currency is invented for a balance that does not
 * exist yet (§6 D12).
 */
export type LedgerOutcome<T> =
  | { ok: true; value: T }
  | { ok: false; code: 'unauthenticated' | 'validation_failed'; field?: string; message?: string };

export async function getMyBalance(
  actorId: string,
  repository: LedgerRepository = postgresLedgerRepository,
): Promise<LedgerOutcome<InstructorBalance[]>> {
  const result = await repository.myBalance(actorId);
  if (isFailure(result)) return { ok: false, code: 'unauthenticated' };
  return { ok: true, value: result };
}
