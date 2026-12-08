import type {
  ReconciliationReference,
  ReconciliationSnapshot,
  ReconciliationTotals,
  ReconciliationWindow,
} from '../domain/reconciliation';

/**
 * A refusal the guarded reads raised, translated from the database's own answer (P11-7 §4.5, D3).
 * `forbidden` is the finance pair turning the caller away; the other two are D4's window rules, which the
 * use case also checks so a bad range never becomes a query.
 */
export type ReconciliationRefusalCode =
  | 'unauthenticated'
  | 'forbidden'
  | 'invalid_period'
  | 'invalid_currency';

export type ReconciliationRefusal = { refused: ReconciliationRefusalCode; detail?: string };

export function isReconciliationRefusal(value: unknown): value is ReconciliationRefusal {
  return typeof value === 'object' && value !== null && 'refused' in value;
}

/** Persistence port (SN-SDD-001 §4). Every read is a guarded function, never DML. */
export interface ReconciliationRepository {
  /** F27: the period's figures, one row per currency. */
  summary(
    actorId: string,
    window: ReconciliationWindow,
  ): Promise<ReconciliationTotals[] | ReconciliationRefusal>;
  /** SN-FS-ADM-F44: the references that disagree, with both figures. */
  references(
    actorId: string,
    window: ReconciliationWindow,
  ): Promise<ReconciliationReference[] | ReconciliationRefusal>;
  /** D10: what the job recorded for the period, newest first. */
  snapshots(
    actorId: string,
    window: ReconciliationWindow,
  ): Promise<ReconciliationSnapshot[] | ReconciliationRefusal>;
}
