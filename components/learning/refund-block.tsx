import { requestOrderRefund } from '@/app/(learner)/dashboard/purchases/[reference]/actions';
import { formatMoney } from '@/lib/money';
import type { RefundEligibility, RefundPolicyReason, RefundState } from '@/modules/refunds';

/**
 * The receipt's refund block (SN-REF-001 §4.8, SN-FS-PAY-001 F10).
 *
 * The policy is the guarded read's answer, not the form's: `eligible` and its reason come from
 * `payments.refund_eligibility`, so the page says why before the learner tries, and the form is
 * offered only where the database would accept the request. The amount is the order's own paid
 * figure (SN-BR-602) and the form carries only the reason — never an amount (D2).
 */
const STATE_LABEL: Record<RefundState, string> = {
  requested: 'Requested',
  approved: 'Approved',
  rejected: 'Rejected',
  processed: 'Refunded',
};

const STATE_NOTE: Record<RefundState, string> = {
  requested: 'Finance is reviewing this request.',
  approved: 'Finance approved this request and records the provider’s refund once it is made.',
  rejected: 'This request was rejected. You can ask again while the policy still allows it.',
  processed: 'The money has been returned and paid access to this course has ended.',
};

const REASON_TEXT: Record<RefundPolicyReason, string> = {
  order_not_refundable: 'Only a paid order can be refunded.',
  already_requested: 'A refund request is already open for this order.',
  already_refunded: 'This order has already been refunded.',
  payment_instant_unknown: 'The payment date is not recorded, so the window cannot be checked.',
  outside_window: 'The refund window has closed.',
  progress_exceeds_policy: 'Your progress is past the refund limit.',
};

function stamp(instant: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(instant));
}

function day(instant: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(instant));
}

function money(amountMinor: number, currency: string): string {
  return formatMoney({ amount: amountMinor, currency });
}

export function RefundBlock({
  reference,
  eligibility,
  unavailable,
  ok,
  error,
}: {
  reference: string;
  /** The guarded read's answer, or null when it could not be read. */
  eligibility: RefundEligibility | null;
  unavailable: boolean;
  ok?: string;
  error?: string;
}) {
  const refund = eligibility?.refund ?? null;
  const deadline =
    eligibility?.paidAt && eligibility.windowDays
      ? new Date(
          new Date(eligibility.paidAt).getTime() + eligibility.windowDays * 24 * 60 * 60 * 1000,
        ).toISOString()
      : null;

  return (
    <section
      aria-labelledby="refund-heading"
      className="mt-8 rounded-card border border-surface-line bg-surface-raised p-6"
    >
      <h2 id="refund-heading" className="text-xl font-semibold tracking-tight">
        Refund
      </h2>

      {(ok || error) && (
        <p
          role={error ? 'alert' : 'status'}
          className={`mt-4 rounded-card border px-4 py-3 text-sm ${
            error
              ? 'border-red-500/40 bg-red-500/10 text-red-200'
              : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
          }`}
        >
          {error ?? ok}
        </p>
      )}

      {unavailable && (
        <p role="alert" className="mt-3 text-sm text-ink-secondary">
          Your refund details could not be loaded just now. Try again in a moment.
        </p>
      )}

      {eligibility && (
        <>
          <p className="mt-2 text-sm text-ink-secondary">
            A refund returns the full {money(eligibility.amountMinor, eligibility.currency)}. You
            may ask within {eligibility.windowDays} days of payment
            {deadline ? ` (until ${day(deadline)})` : ''} and while your progress is at or below{' '}
            {eligibility.maxProgressPercent}%.
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Your progress on this course is {eligibility.progressPercent}%.
          </p>

          {refund && (
            <>
              <dl className="mt-4 divide-y divide-surface-line rounded-card border border-surface-line px-4">
                {[
                  { term: 'State', detail: STATE_LABEL[refund.state] },
                  { term: 'Requested', detail: stamp(refund.requestedAt) },
                  ...(refund.decidedAt
                    ? [{ term: 'Decided', detail: stamp(refund.decidedAt) }]
                    : []),
                  ...(refund.decisionReason
                    ? [{ term: 'Decision reason', detail: refund.decisionReason }]
                    : []),
                  ...(refund.processedAt
                    ? [{ term: 'Refunded', detail: stamp(refund.processedAt) }]
                    : []),
                  ...(refund.providerReference
                    ? [
                        {
                          term: 'Provider reference',
                          detail: <span className="font-mono">{refund.providerReference}</span>,
                        },
                      ]
                    : []),
                ].map((row) => (
                  <div key={row.term} className="flex flex-wrap justify-between gap-3 py-3 text-sm">
                    <dt className="text-ink-muted">{row.term}</dt>
                    <dd className="text-right text-ink-primary">{row.detail}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-sm text-ink-secondary">{STATE_NOTE[refund.state]}</p>
            </>
          )}

          {eligibility.eligible && (
            <form action={requestOrderRefund} className="mt-5">
              <input type="hidden" name="reference" value={reference} />
              <label htmlFor="refund-reason" className="text-sm font-medium">
                Why are you asking for a refund?
              </label>
              <textarea
                id="refund-reason"
                name="reason"
                required
                maxLength={1000}
                className="mt-2 min-h-28 w-full rounded-xl border border-line-strong bg-surface-raised px-4 py-2.5 text-sm"
              />
              <button className="btn-primary mt-3" type="submit">
                Request a refund
              </button>
            </form>
          )}

          {!eligibility.eligible && !refund && eligibility.reason && (
            <p className="mt-3 text-sm text-ink-secondary">{REASON_TEXT[eligibility.reason]}</p>
          )}

          {!eligibility.eligible && refund && refund.state === 'rejected' && eligibility.reason && (
            <p className="mt-3 text-sm text-ink-secondary">{REASON_TEXT[eligibility.reason]}</p>
          )}
        </>
      )}

      <p className="mt-5 text-xs text-ink-muted">
        A refund request does not move any money by itself: finance decides, then records the
        provider’s refund, and only that record reverses the sale.
      </p>
    </section>
  );
}
