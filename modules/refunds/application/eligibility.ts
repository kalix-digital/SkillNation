import type { RefundEligibility } from '../domain/refunds';
import {
  isRefundRefusal,
  type RefundRepository,
} from '../ports/refund-repository';
import { postgresRefundRepository } from '../adapters/postgres-refund-repository';
import { failure, failureFrom, type RefundOutcome } from './failure';

/**
 * F10/D7: the policy's answer for one order, for the order's owner or a staff member holding
 * finance, admin or super_admin. The database refuses a learner's foreign reference `not_found`
 * rather than confirming the order exists (SN-REF-001 S2).
 */
export async function getRefundEligibility(
  actorId: string,
  reference: string,
  repository: RefundRepository = postgresRefundRepository,
): Promise<RefundOutcome<RefundEligibility>> {
  const trimmed = reference.trim();
  if (trimmed === '') {
    return failure('validation_failed', {
      message: 'Choose an order.',
      fields: { reference: 'Choose an order.' },
    });
  }

  const result = await repository.eligibility(actorId, trimmed);
  if (isRefundRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}
