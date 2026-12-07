/**
 * SN-REF-001 §4.1/§4.2/§4.8 and SN-FS-PAY-001 §4 F10, §12: what a refund is.
 *
 * Declarations only — the policy, the four states and every money movement are decided by the
 * guarded database functions (proven by `supabase/tests/refund_*.sql`), and this module translates
 * them for the route and the console.
 */

/** §8.4/§7.4's four states: a request, a decision, and the money actually returned. */
export type RefundState = 'requested' | 'approved' | 'rejected' | 'processed';

/** SN-FS-PAY-001 §12's machine-readable answer, from both the read and the write. */
export type RefundPolicyReason =
  | 'order_not_refundable'
  | 'already_requested'
  | 'already_refunded'
  | 'payment_instant_unknown'
  | 'outside_window'
  | 'progress_exceeds_policy';

/** §11/D5: the two settings the policy is derived from, read from `admin.settings` in the database. */
export type RefundPolicy = {
  windowDays: number;
  progressPercent: number;
  maxProgressPercent: number;
};

/** The refund facts the receipt and the console show, whichever state the row is in. */
export type RefundSummary = {
  id: string;
  state: RefundState;
  requestedAt: string;
  decidedAt: string | null;
  decisionReason: string | null;
  processedAt: string | null;
  providerReference: string | null;
};

/**
 * D7/F10: the guarded read both surfaces answer with. `amountMinor` is the order's own paid figure
 * (SN-BR-602), never a parameter, and `reason` is null when the order is inside the policy.
 */
export type RefundEligibility = RefundPolicy & {
  orderId: string;
  amountMinor: number;
  currency: string;
  paidAt: string | null;
  eligible: boolean;
  reason: RefundPolicyReason | null;
  refund: RefundSummary | null;
};

/** The finance queue's row: the decision needs the learner and the policy's own progress figure. */
export type FinanceRefund = {
  id: string;
  orderId: string;
  orderReference: string;
  courseTitle: string;
  learnerAccountId: string;
  learnerDisplayName: string | null;
  amountMinor: number;
  currency: string;
  state: RefundState;
  reason: string;
  requestedBy: string;
  requestedAt: string;
  progressPercent: number;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionReason: string | null;
  processedAt: string | null;
  providerReference: string | null;
};

/** F10's one decision: approve, or reject with the reason the learner is shown. */
export type RefundDecision = {
  approve: boolean;
  reason: string | null;
};
