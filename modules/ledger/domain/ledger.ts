/**
 * SN-FS-PAY-001 §5 F23/F24 and §4.1: what a balance and a statement are.
 *
 * These are declarations only: the arithmetic lives in the database functions (proven by
 * `supabase/tests/ledger_balances.sql`), and the page key is the entry's `sequence`, not an
 * instant, because two credits written in one transaction share `created_at`.
 */

/** F23 / §4.1: one derived figure set for the caller's payable account in one currency. */
export type InstructorBalance = {
  currency: string;
  /** The sum of the account's append-only entries, at every boundary. */
  postedMinor: number;
  /** The net of the earnings fulfilment has posted but the platform has not settled (SN-BR-601). */
  pendingMinor: number;
  /** Zero until P11-5's withdrawals exist (Q1). */
  reservedMinor: number;
  /** `posted − pending − reserved`, negative when a refund has not been earned back (SN-BR-611). */
  availableMinor: number;
};

/** SN-BR-607: settlement is what moves `pending` to `available` (P11-4). */
export type EarningState = 'pending' | 'available' | 'withdrawn' | 'reversed';

/** F24: one sale on the statement, joined to the order and the course it names. */
export type EarningLine = {
  /** The credit entry's monotonic sequence, which is both the order and the page key. */
  sequence: string;
  earnedAt: string;
  courseTitle: string;
  grossMinor: number;
  commissionMinor: number;
  netMinor: number;
  commissionRateBps: number;
  state: EarningState;
  /** The settlement date the statement shows; null while the earning is pending. */
  availableAt: string | null;
  currency: string;
};

/** One page of the statement, with the cursor the next page starts before. */
export type EarningsPage = {
  lines: EarningLine[];
  nextCursor: string | null;
};
