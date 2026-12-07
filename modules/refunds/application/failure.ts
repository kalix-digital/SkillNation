import type { RefundPolicyReason } from '../domain/refunds';
import type { RefundRefusal, RefundRefusalCode } from '../ports/refund-repository';

/** The refusal in the words the surface shows, with §12's policy reason when there is one. */
export type RefundFailure = {
  ok: false;
  code: RefundRefusalCode;
  message: string;
  fields?: Record<string, string>;
  policyReason?: RefundPolicyReason;
};

/** Every use case answers this pair, so a route translates one shape. */
export type RefundOutcome<T> = { ok: true; value: T } | RefundFailure;

const MESSAGES: Record<RefundRefusalCode, string> = {
  unauthenticated: 'Sign in to continue.',
  forbidden: 'Staff access only.',
  not_found: 'That order was not found.',
  validation_failed: 'Please correct the request.',
  order_not_refundable: 'That order cannot be refunded.',
  already_requested: 'A refund is already open for that order.',
  refund_not_eligible: 'The refund is outside the policy.',
  self_decision: 'A refund cannot be decided by the person who requested it.',
  already_decided: 'That refund has already been decided.',
  reason_required: 'Give a reason.',
  approval_required: 'Approve the refund before recording it.',
  already_processed: 'That refund has already been processed.',
  invalid_reference: 'Send the provider reference.',
};

/** SN-FS-PAY-001 §12: the refusal says which part of the policy answered. */
function messageFor(failure: RefundFailure): string {
  if (failure.code === 'refund_not_eligible' || failure.code === 'order_not_refundable') {
    switch (failure.policyReason) {
      case 'outside_window':
        return 'The refund window has closed.';
      case 'progress_exceeds_policy':
        return 'Your progress is past the refund limit.';
      case 'already_refunded':
        return 'That order has already been refunded.';
      case 'already_requested':
        return 'A refund is already open for that order.';
      case 'payment_instant_unknown':
        return 'The payment date is not recorded for that order.';
      case 'order_not_refundable':
        return 'That order cannot be refunded.';
    }
  }
  return MESSAGES[failure.code];
}

export function failure(
  code: RefundRefusalCode,
  extra: Partial<Omit<RefundFailure, 'ok' | 'code' | 'message'>> & { message?: string } = {},
): RefundFailure {
  const draft: RefundFailure = { ok: false, code, message: '' };
  if (extra.fields) draft.fields = extra.fields;
  if (extra.policyReason !== undefined) draft.policyReason = extra.policyReason;
  draft.message = extra.message ?? messageFor(draft);
  return draft;
}

export function failureFrom(refusal: RefundRefusal): RefundFailure {
  const extra: Parameters<typeof failure>[1] = {};
  if (refusal.detail && refusal.refused === 'validation_failed') {
    extra.fields = { [refusal.detail]: 'Please correct the request.' };
  }
  if (refusal.policyReason !== undefined) extra.policyReason = refusal.policyReason;
  return failure(refusal.refused, extra);
}
