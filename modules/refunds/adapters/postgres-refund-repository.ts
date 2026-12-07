import { readAs } from '@/lib/db';
import type {
  FinanceRefund,
  RefundEligibility,
  RefundPolicyReason,
  RefundState,
  RefundSummary,
} from '../domain/refunds';
import {
  isRefundRefusal,
  type RefundRefusal,
  type RefundRepository,
} from '../ports/refund-repository';

type EligibilityRow = {
  order_id: string;
  amount_minor: string;
  currency: string;
  paid_at: Date | null;
  window_days: number;
  progress_percent: number;
  max_progress_percent: number;
  refund_id: string | null;
  refund_state: RefundState | null;
  requested_at: Date | null;
  decided_at: Date | null;
  decision_reason: string | null;
  processed_at: Date | null;
  provider_reference: string | null;
  eligible: boolean;
  reason: RefundPolicyReason | null;
};

type FinanceRow = {
  id: string;
  order_id: string;
  order_reference: string;
  course_title: string;
  learner_account_id: string;
  learner_display_name: string | null;
  amount_minor: string;
  currency: string;
  state: RefundState;
  reason: string;
  requested_by: string;
  requested_at: Date;
  progress_percent: number;
  decided_by: string | null;
  decided_at: Date | null;
  decision_reason: string | null;
  processed_at: Date | null;
  provider_reference: string | null;
};

function iso(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

function toSummary(row: EligibilityRow): RefundSummary | null {
  if (!row.refund_id || !row.refund_state || !row.requested_at) return null;
  return {
    id: row.refund_id,
    state: row.refund_state,
    requestedAt: row.requested_at.toISOString(),
    decidedAt: iso(row.decided_at),
    decisionReason: row.decision_reason,
    processedAt: iso(row.processed_at),
    providerReference: row.provider_reference,
  };
}

function toEligibility(row: EligibilityRow): RefundEligibility {
  return {
    orderId: row.order_id,
    amountMinor: Number(row.amount_minor),
    currency: row.currency.trim(),
    paidAt: iso(row.paid_at),
    windowDays: row.window_days,
    progressPercent: row.progress_percent,
    maxProgressPercent: row.max_progress_percent,
    eligible: row.eligible,
    reason: row.reason,
    refund: toSummary(row),
  };
}

function toFinanceRefund(row: FinanceRow): FinanceRefund {
  return {
    id: row.id,
    orderId: row.order_id,
    orderReference: row.order_reference,
    courseTitle: row.course_title,
    learnerAccountId: row.learner_account_id,
    learnerDisplayName: row.learner_display_name,
    amountMinor: Number(row.amount_minor),
    currency: row.currency.trim(),
    state: row.state,
    reason: row.reason,
    requestedBy: row.requested_by,
    requestedAt: row.requested_at.toISOString(),
    progressPercent: row.progress_percent,
    decidedBy: row.decided_by,
    decidedAt: iso(row.decided_at),
    decisionReason: row.decision_reason,
    processedAt: iso(row.processed_at),
    providerReference: row.provider_reference,
  };
}

/** The functions' DETAIL carries the policy's reason, not only the refusal (SN-FS-PAY-001 §12). */
function policyReason(detail: string | undefined): RefundPolicyReason | undefined {
  if (!detail) return undefined;
  try {
    const parsed = JSON.parse(detail) as Record<string, unknown>;
    const reason = parsed.reason;
    return typeof reason === 'string' ? (reason as RefundPolicyReason) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Every rule is its own message with 22023, 42501, 23505, 23514 or P0002; pg surfaces all of them as
 * a DatabaseError, so the message identifies the rule — checked before the SQLSTATE catch-all,
 * because a `self_decision` and a `forbidden` are both 42501.
 */
function mapRefusal(error: unknown): RefundRefusal {
  const code = (error as { code?: string })?.code;
  const message = error instanceof Error ? error.message : '';
  const detail = (error as { detail?: string })?.detail;
  const has = (needle: string): boolean => message.includes(needle);

  if (has('unauthenticated')) return { refused: 'unauthenticated' };
  if (has('self_decision')) return { refused: 'self_decision' };
  if (has('already_decided')) return { refused: 'already_decided', detail };
  if (has('already_processed')) return { refused: 'already_processed', detail };
  if (has('approval_required')) return { refused: 'approval_required' };
  if (has('reason_required')) return { refused: 'reason_required' };
  if (has('invalid_reference')) return { refused: 'invalid_reference' };
  if (has('refund_already_requested')) return { refused: 'already_requested', detail };
  if (has('refund_not_eligible')) {
    return { refused: 'refund_not_eligible', detail, policyReason: policyReason(detail) };
  }
  if (has('order_not_refundable')) {
    return { refused: 'order_not_refundable', detail, policyReason: policyReason(detail) };
  }
  if (has('invalid_limit')) return { refused: 'validation_failed', detail: 'limit' };
  if (has('forbidden')) return { refused: 'forbidden' };
  if (has('not_found') || code === 'P0002') return { refused: 'not_found' };
  if (code === '42501') return { refused: 'forbidden' };

  throw error;
}

export const postgresRefundRepository: RefundRepository = {
  async eligibility(actorId, reference) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<EligibilityRow>(
            `select * from payments.refund_eligibility($1::text)`,
            [reference],
          );
          const row = result.rows[0];
          if (!row) throw new Error('refund_eligibility returned no row');
          return toEligibility(row);
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async request(actorId, reference, reason) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          await client.query(`select payments.request_refund($1::text, $2::text)`, [
            reference,
            reason,
          ]);

          // The refunds table is closed to every browser role, so the created row is read back
          // through the guarded read the receipt uses.
          const result = await client.query<EligibilityRow>(
            `select * from payments.refund_eligibility($1::text)`,
            [reference],
          );
          const row = result.rows[0];
          if (!row) throw new Error('refund_eligibility returned no row');
          return toEligibility(row);
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async financeQueue(actorId, query) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<FinanceRow>(
            `select * from payments.finance_refunds($1::payments.refund_state, $2::int)`,
            [query.state, query.limit],
          );
          return result.rows.map(toFinanceRefund);
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async decide(actorId, id, approve, reason) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<{ state: RefundState }>(
            `select payments.decide_refund($1::uuid, $2::boolean, $3::text) as state`,
            [id, approve, reason],
          );
          const state = result.rows[0]?.state;
          if (!state) throw new Error('decide_refund returned no state');
          return { id, state };
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async process(actorId, id, providerReference) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<{ state: RefundState }>(
            `select payments.process_refund($1::uuid, $2::text) as state`,
            [id, providerReference],
          );
          const state = result.rows[0]?.state;
          if (!state) throw new Error('process_refund returned no state');
          return { id, state };
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },

  async fail(actorId, id, reason) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<{ state: RefundState }>(
            `select payments.fail_refund($1::uuid, $2::text) as state`,
            [id, reason],
          );
          const state = result.rows[0]?.state;
          if (!state) throw new Error('fail_refund returned no state');
          return { id, state };
        },
        actorId,
      );
    } catch (error) {
      return mapRefusal(error);
    }
  },
};

export { isRefundRefusal };
