import type { RefundEligibility } from '@/modules/refunds';

/**
 * SN-API-036's answer (SN-REF-001 §4.8): the refund's state beside the policy facts, so the receipt
 * can render the answer without a second read. The amount is the order's own paid figure.
 */
export function refundView(eligibility: RefundEligibility): Record<string, unknown> {
  return {
    id: eligibility.refund?.id ?? null,
    status: eligibility.refund?.state ?? null,
    amount: { amount: eligibility.amountMinor, currency: eligibility.currency },
    policy: {
      windowDays: eligibility.windowDays,
      progressPercent: eligibility.progressPercent,
      maxProgressPercent: eligibility.maxProgressPercent,
      eligible: eligibility.eligible,
      reason: eligibility.reason,
    },
    requestedAt: eligibility.refund?.requestedAt ?? null,
    decidedAt: eligibility.refund?.decidedAt ?? null,
    decisionReason: eligibility.refund?.decisionReason ?? null,
    processedAt: eligibility.refund?.processedAt ?? null,
    providerReference: eligibility.refund?.providerReference ?? null,
  };
}
