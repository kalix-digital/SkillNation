import { readAs } from '@/lib/db';
import type {
  ReconciliationReference,
  ReconciliationReferenceKind,
  ReconciliationSnapshot,
  ReconciliationTotals,
  ReconciliationWindow,
} from '../domain/reconciliation';
import {
  isReconciliationRefusal,
  type ReconciliationRefusal,
  type ReconciliationRepository,
} from '../ports/reconciliation-repository';

type TotalsRow = {
  currency: string;
  provider_paid_minor: string;
  provider_refunded_minor: string;
  ledger_sale_minor: string;
  commission_minor: string;
  earning_minor: string;
  ledger_reversal_minor: string;
  payout_minor: string;
  payout_ledger_minor: string;
  adjustment_minor: string;
  variance_minor: string;
};

type ReferenceRow = {
  kind: ReconciliationReferenceKind;
  reference: string;
  detail: string;
  expected_minor: string;
  actual_minor: string;
};

type SnapshotRow = TotalsRow & {
  day: Date;
  reference_count: number;
  created_at: Date;
};

/**
 * The database's refusals, in the module's words. `42501` is the finance guard (or no session); `22023`
 * is D4's window rule, and the DETAIL tells a malformed currency from a bad period.
 */
function toRefusal(error: unknown): ReconciliationRefusal {
  const code = (error as { code?: string }).code;
  const detail = (error as { detail?: string }).detail;
  if (code === '42501') return { refused: 'forbidden', detail };
  if (code === '22023') {
    return { refused: detail && /^[A-Z]{1,3}$/.test(detail) ? 'invalid_currency' : 'invalid_period', detail };
  }
  throw error;
}

function toTotals(row: TotalsRow): ReconciliationTotals {
  return {
    currency: row.currency,
    providerPaidMinor: Number(row.provider_paid_minor),
    providerRefundedMinor: Number(row.provider_refunded_minor),
    ledgerSaleMinor: Number(row.ledger_sale_minor),
    commissionMinor: Number(row.commission_minor),
    earningMinor: Number(row.earning_minor),
    ledgerReversalMinor: Number(row.ledger_reversal_minor),
    payoutMinor: Number(row.payout_minor),
    payoutLedgerMinor: Number(row.payout_ledger_minor),
    adjustmentMinor: Number(row.adjustment_minor),
    varianceMinor: Number(row.variance_minor),
  };
}

export const postgresReconciliationRepository: ReconciliationRepository = {
  /** F27 / §13: the period's totals, one row per currency that moved money in it. */
  async summary(actorId: string, window: ReconciliationWindow) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<TotalsRow>(
            `select * from ledger.finance_summary($1::date, $2::date, $3::char(3))`,
            [window.from, window.to, window.currency],
          );
          return result.rows.map(toTotals);
        },
        actorId,
      );
    } catch (error) {
      return toRefusal(error);
    }
  },

  /** SN-FS-ADM-F44: the failing references behind the variance. */
  async references(actorId: string, window: ReconciliationWindow) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<ReferenceRow>(
            `select * from ledger.reconciliation_detail($1::date, $2::date, $3::char(3))`,
            [window.from, window.to, window.currency],
          );
          return result.rows.map<ReconciliationReference>((row) => ({
            kind: row.kind,
            reference: row.reference,
            detail: row.detail,
            expectedMinor: Number(row.expected_minor),
            actualMinor: Number(row.actual_minor),
          }));
        },
        actorId,
      );
    } catch (error) {
      return toRefusal(error);
    }
  },

  /** D10: the snapshots the job recorded, newest first. */
  async snapshots(actorId: string, window: ReconciliationWindow) {
    try {
      return await readAs(
        'authenticated',
        async (client) => {
          const result = await client.query<SnapshotRow>(
            `select day, currency, provider_paid_minor, provider_refunded_minor, ledger_sale_minor,
                    commission_minor, earning_minor, ledger_reversal_minor, payout_minor,
                    payout_ledger_minor, adjustment_minor, variance_minor, reference_count, created_at
               from ledger.reconciliation_history($1::date, $2::date, $3::char(3))`,
            [window.from, window.to, window.currency],
          );
          return result.rows.map<ReconciliationSnapshot>((row) => ({
            day: row.day.toISOString().slice(0, 10),
            ...toTotals(row),
            referenceCount: Number(row.reference_count),
            createdAt: row.created_at.toISOString(),
          }));
        },
        actorId,
      );
    } catch (error) {
      return toRefusal(error);
    }
  },
};

export { isReconciliationRefusal };
