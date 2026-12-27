import {
  decideRefundRequest,
  failRefundRequest,
  processRefundRequest,
} from '@/app/admin/actions';
import { formatMoney } from '@/lib/money';
import type {
  FinanceRefund,
  RefundEligibility,
  RefundPolicyReason,
  RefundState,
} from '@/modules/refunds';

/**
 * The order detail's refund panel (SN-REF-001 §4.8, SN-FS-PAY-001 F10).
 *
 * It shows the request with the learner's own words, the policy's answer, and the three console
 * writes: approve or reject with a reason, record the provider's refund, and record a failed
 * attempt. Each is a server action over the module's use cases (D12), so the reason rules, the
 * self-decision refusal and the approval gate cannot drift from the routes.
 *
 * The learner's request reason is read from the finance queue (`payments.finance_refunds`), which
 * is the only guarded read that carries it; the refund's state, decision and policy facts come
 * from `payments.refund_eligibility`. When the queue window does not hold the row, the state and
 * the actions still render from the eligibility read.
 */
const STATE_LABEL: Record<RefundState, string> = {
  requested: 'Requested',
  approved: 'Approved',
  rejected: 'Rejected',
  processed: 'Refunded',
};

const REASON_TEXT: Record<RefundPolicyReason, string> = {
  order_not_refundable: 'The order is not paid, so there is nothing to refund.',
  already_requested: 'A refund is already open for this order.',
  already_refunded: 'This order has already been refunded.',
  payment_instant_unknown: 'The payment date is not recorded, so the window cannot be checked.',
  outside_window: 'The refund window has closed.',
  progress_exceeds_policy: 'The learner’s progress is past the refund limit.',
};

function stamp(instant: string | null): string {
  if (!instant) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(instant));
}

function money(amountMinor: number, currency: string): string {
  return formatMoney({ amount: amountMinor, currency });
}

export function AdminRefundPanel({
  reference,
  eligibility,
  request,
  unavailable,
  ok,
  error,
}: {
  reference: string;
  eligibility: RefundEligibility | null;
  request: FinanceRefund | null;
  unavailable: boolean;
  ok?: string;
  error?: string;
}) {
  const refundId = request?.id ?? eligibility?.refund?.id ?? null;
  const state = request?.state ?? eligibility?.refund?.state ?? null;
  const amountMinor = request?.amountMinor ?? eligibility?.amountMinor ?? 0;
  const currency = request?.currency ?? eligibility?.currency ?? 'NGN';

  return (
    <section
      aria-labelledby="refund-panel-heading"
      className="mt-8 rounded-2xl border border-white/10 bg-surface-raised/80 p-6"
    >
      <h2 id="refund-panel-heading" className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
        <span aria-hidden="true" className="h-1.5 w-6 rounded-full bg-ember-gradient" />
        Refund
      </h2>
      <p className="mt-1 text-sm text-ink-secondary">
        Finance decides once; recording the provider’s refund reverses the ledger and ends paid
        access. A failed attempt is recorded and the approval stands.
      </p>

      {(ok || error) && (
        <p
          role={error ? 'alert' : 'status'}
          className={`mt-4 rounded-2xl border px-4 py-3 text-sm ${
            error
              ? 'border-red-500/40 bg-red-500/10 text-red-200'
              : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
          }`}
        >
          {error ?? ok}
        </p>
      )}

      {unavailable && !eligibility && (
        <p role="alert" className="mt-3 text-sm text-ink-secondary">
          The refund could not be read just now. Try again in a moment.
        </p>
      )}

      {eligibility && (
        <>
          <p className="mt-2 text-sm text-ink-secondary">
            A refund returns the full {money(eligibility.amountMinor, eligibility.currency)}.{' '}
            {eligibility.eligible
              ? 'The order is inside the policy.'
              : eligibility.reason
                ? REASON_TEXT[eligibility.reason]
                : 'The order is outside the policy.'}{' '}
            The window is {eligibility.windowDays} days and the limit is{' '}
            {eligibility.maxProgressPercent}% progress; the learner is at{' '}
            {eligibility.progressPercent}%.
          </p>

          {refundId && state ? (
            <>
              <dl className="mt-4 divide-y divide-white/10 rounded-2xl border border-white/10 bg-surface-base/40 px-4">
                {[
                  { term: 'State', detail: STATE_LABEL[state] },
                  { term: 'Amount', detail: money(amountMinor, currency) },
                  ...(request
                    ? [
                        { term: 'Requested by', detail: request.learnerDisplayName ?? 'Learner' },
                        { term: 'Requested', detail: stamp(request.requestedAt) },
                        { term: 'Learner’s reason', detail: request.reason },
                      ]
                    : [
                        {
                          term: 'Requested',
                          detail: stamp(eligibility.refund?.requestedAt ?? null),
                        },
                      ]),
                  ...(request?.decidedAt || eligibility.refund?.decidedAt
                    ? [
                        {
                          term: 'Decided',
                          detail: stamp(request?.decidedAt ?? eligibility.refund?.decidedAt ?? null),
                        },
                      ]
                    : []),
                  ...(request?.decisionReason || eligibility.refund?.decisionReason
                    ? [
                        {
                          term: 'Decision reason',
                          detail:
                            request?.decisionReason ?? eligibility.refund?.decisionReason ?? '—',
                        },
                      ]
                    : []),
                  ...(request?.processedAt || eligibility.refund?.processedAt
                    ? [
                        {
                          term: 'Refunded',
                          detail: stamp(
                            request?.processedAt ?? eligibility.refund?.processedAt ?? null,
                          ),
                        },
                      ]
                    : []),
                  ...(request?.providerReference || eligibility.refund?.providerReference
                    ? [
                        {
                          term: 'Provider reference',
                          detail: (
                            <span className="font-mono">
                              {request?.providerReference ?? eligibility.refund?.providerReference}
                            </span>
                          ),
                        },
                      ]
                    : []),
                ].map((row) => (
                  <div key={row.term} className="flex flex-wrap justify-between gap-3 py-3 text-sm">
                    <dt className="text-ink-muted">{row.term}</dt>
                    <dd className="max-w-[70%] text-right text-ink-primary">{row.detail}</dd>
                  </div>
                ))}
              </dl>

              {state === 'requested' && (
                <div className="mt-4 flex flex-wrap items-end gap-3">
                  <form action={decideRefundRequest}>
                    <input type="hidden" name="refundId" value={refundId} />
                    <input type="hidden" name="reference" value={reference} />
                    <input type="hidden" name="approve" value="true" />
                    <button className="btn-primary !py-1.5 text-sm" type="submit">
                      Approve refund
                    </button>
                  </form>
                  <form action={decideRefundRequest} className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="refundId" value={refundId} />
                    <input type="hidden" name="reference" value={reference} />
                    <input type="hidden" name="approve" value="false" />
                    <label className="text-xs">
                      <span className="sr-only">Reason for rejection</span>
                      <input
                        className="input !py-1.5"
                        name="reason"
                        required
                        maxLength={1000}
                        placeholder="Reason for rejection"
                      />
                    </label>
                    <button className="btn-ghost !py-1.5 text-sm" type="submit">
                      Reject refund
                    </button>
                  </form>
                </div>
              )}

              {state === 'approved' && (
                <div className="mt-4 flex flex-col gap-3">
                  <details>
                    <summary className="cursor-pointer text-sm font-medium">
                      Record the provider’s refund
                    </summary>
                    <form action={processRefundRequest} className="mt-3 flex flex-wrap items-end gap-2">
                      <input type="hidden" name="refundId" value={refundId} />
                      <input type="hidden" name="reference" value={reference} />
                      <label className="text-xs">
                        <span className="sr-only">Provider reference</span>
                        <input
                          className="input !py-1.5"
                          name="providerReference"
                          required
                          maxLength={120}
                          placeholder="Refund reference"
                        />
                      </label>
                      <button className="btn-primary !py-1.5 text-sm" type="submit">
                        Record refund
                      </button>
                    </form>
                    <p className="mt-2 text-xs text-ink-muted">
                      Processing appends the two reversal debits, marks the earning reversed, moves
                      the order to refunded and revokes the purchase entitlement.
                    </p>
                  </details>

                  <details>
                    <summary className="cursor-pointer text-sm font-medium">
                      Record a failed attempt
                    </summary>
                    <form action={failRefundRequest} className="mt-3 flex flex-wrap items-end gap-2">
                      <input type="hidden" name="refundId" value={refundId} />
                      <input type="hidden" name="reference" value={reference} />
                      <label className="text-xs">
                        <span className="sr-only">Reason the refund failed</span>
                        <input
                          className="input !py-1.5"
                          name="reason"
                          required
                          maxLength={1000}
                          placeholder="Why the refund failed"
                        />
                      </label>
                      <button className="btn-ghost !py-1.5 text-sm" type="submit">
                        Mark failed
                      </button>
                    </form>
                  </details>
                </div>
              )}
            </>
          ) : (
            <p className="mt-4 text-sm text-ink-secondary">
              No refund has been requested for this order.
            </p>
          )}
        </>
      )}

      <p className="mt-5 text-xs text-ink-muted">
        The decision and the processing each write one audit row and one in-app notice to the
        learner; a failed attempt writes an audit row and no notice. The provider’s refund is
        recorded here, never initiated.
      </p>
    </section>
  );
}
