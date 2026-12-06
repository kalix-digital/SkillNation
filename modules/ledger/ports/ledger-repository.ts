import type { EarningLine, InstructorBalance } from '../domain/ledger';

/**
 * The only refusal the guarded reads raise for a caller: `42501 unauthenticated` when there is no
 * session. An account without an instructor profile is refused by the route, because the caller's own
 * status already arrives with the actor and the balance read answers no row rather than an error.
 */
export type LedgerFailure = { status: 'unauthenticated' };

export type BalanceResult = InstructorBalance[] | LedgerFailure;

export type EarningsResult = EarningLine[] | LedgerFailure;

/** Persistence port for the P11-3 reads (SN-SDD-001 §4). */
export interface LedgerRepository {
  /** SN-API-060 / F23: the caller's own payable accounts, one per currency. */
  myBalance(actorId: string): Promise<BalanceResult>;
  /**
   * SN-API-052 / F24: the caller's own earnings, newest first, before the given sequence. The
   * database owns the page order and the limit, so nothing is filtered here.
   */
  myEarnings(
    actorId: string,
    query: { limit: number; beforeSequence: string | null },
  ): Promise<EarningsResult>;
  /**
   * SN-FS-PAY-F26 / P11-4 §4.2: promotes up to `limit` ready earnings `pending → available` as
   * the connection owner, behind `ledger.promote_earnings(int)`, and returns how many it promoted.
   *
   * There is no actor and no session here: the job is the system, the function is closed to every
   * browser role (D1), and the `state = 'pending'` guard is the idempotency (§4.3). A real fault is
   * thrown so the route answers `500` rather than `0`, because a zero on a fault would make a broken
   * job look like a quiet hour.
   */
  promoteDueEarnings(limit: number): Promise<number>;
}
