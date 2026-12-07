import type {
  FinanceRefund,
  RefundEligibility,
  RefundPolicyReason,
  RefundState,
} from '../domain/refunds';

/**
 * A refusal the database raised, translated from its message and DETAIL (SN-REF-001 §4.2/§4.6).
 * `policyReason` carries §12's answer — the window, the progress limit, an order already refunded —
 * so the surface can say why, not only that.
 */
export type RefundRefusalCode =
  | 'unauthenticated'
  | 'forbidden'
  | 'not_found'
  | 'validation_failed'
  | 'order_not_refundable'
  | 'already_requested'
  | 'refund_not_eligible'
  | 'self_decision'
  | 'already_decided'
  | 'reason_required'
  | 'approval_required'
  | 'already_processed'
  | 'invalid_reference';

export type RefundRefusal = {
  refused: RefundRefusalCode;
  detail?: string;
  policyReason?: RefundPolicyReason;
};

export function isRefundRefusal(value: unknown): value is RefundRefusal {
  return typeof value === 'object' && value !== null && 'refused' in value;
}

export type QueueQuery = { state: RefundState | null; limit: number };

/** Persistence port (SN-SDD-001 §4). Every write goes through a guarded function, never DML. */
export interface RefundRepository {
  /** F10/D7: the policy's answer before the caller tries, for the order the caller may read. */
  eligibility(actorId: string, reference: string): Promise<RefundEligibility | RefundRefusal>;
  /** F10/SN-API-036: one row with the order's own amount, and the facts it reads back as. */
  request(
    actorId: string,
    reference: string,
    reason: string,
  ): Promise<RefundEligibility | RefundRefusal>;
  /** F10's finance queue, guarded to the finance roles. */
  financeQueue(actorId: string, query: QueueQuery): Promise<FinanceRefund[] | RefundRefusal>;
  /** F10: approve or reject, once. */
  decide(
    actorId: string,
    id: string,
    approve: boolean,
    reason: string | null,
  ): Promise<{ id: string; state: RefundState } | RefundRefusal>;
  /** F10/D8: records the provider's refund reference and fulfils the reversal in one transaction. */
  process(
    actorId: string,
    id: string,
    providerReference: string,
  ): Promise<{ id: string; state: RefundState } | RefundRefusal>;
  /** D9/D15: a provider-side failure, recorded without losing the approval. */
  fail(
    actorId: string,
    id: string,
    reason: string,
  ): Promise<{ id: string; state: RefundState } | RefundRefusal>;
}
