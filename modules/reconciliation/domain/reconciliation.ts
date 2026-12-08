/**
 * SN-FS-PAY-001 §5 F27 and §13: what a reconciliation report is.
 *
 * These are declarations only. The arithmetic lives in `ledger.reconciliation_totals` and the failing
 * references in `ledger.reconciliation_findings` (P11-7 §4.2–§4.5), where `supabase/tests/reconciliation.sql`
 * proves them; this module transports their rows and refuses a window the database would refuse.
 */

/** One currency's period figures. `varianceMinor` is `(paid − refunded) − (sale − reversal)`. */
export type ReconciliationTotals = {
  currency: string;
  providerPaidMinor: number;
  providerRefundedMinor: number;
  ledgerSaleMinor: number;
  commissionMinor: number;
  earningMinor: number;
  ledgerReversalMinor: number;
  payoutMinor: number;
  payoutLedgerMinor: number;
  adjustmentMinor: number;
  varianceMinor: number;
};

/** The kinds of reference the detail can name (§4.3, D8). */
export type ReconciliationReferenceKind = 'order' | 'refund' | 'payout' | 'entry';

/** One reference that disagrees with what the money says it should be (SN-FS-ADM-F44). */
export type ReconciliationReference = {
  kind: ReconciliationReferenceKind;
  reference: string;
  detail: string;
  expectedMinor: number;
  actualMinor: number;
};

/** One day the job recorded, exactly as it found it (D1, D10). */
export type ReconciliationSnapshot = {
  day: string;
  currency: string;
  providerPaidMinor: number;
  providerRefundedMinor: number;
  ledgerSaleMinor: number;
  commissionMinor: number;
  earningMinor: number;
  ledgerReversalMinor: number;
  payoutMinor: number;
  payoutLedgerMinor: number;
  adjustmentMinor: number;
  varianceMinor: number;
  referenceCount: number;
  createdAt: string;
};

/** An inclusive period of days, UTC, with an optional currency (D4). */
export type ReconciliationWindow = { from: string; to: string; currency: string | null };

export type LedgerSummary = {
  window: ReconciliationWindow;
  totals: ReconciliationTotals[];
  references: ReconciliationReference[];
  snapshots: ReconciliationSnapshot[];
  /** True when every currency's variance is zero: criterion 6's answer for this period. */
  balanced: boolean;
};
