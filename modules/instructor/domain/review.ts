import type { ApplicationPayload, ApplicationState } from './application';

/**
 * Staff review types (SN-MOD-006 s4 F04/F05/F12, SN-FS-IM-001).
 *
 * Declarations only: the capability guards, the state machine and the reason rules live in
 * `instructor.decide_application` / `instructor.revoke_instructor` and in the use cases.
 */

/** The three answers SN-API-103 accepts (the SQL function also takes its stored spelling). */
export type ReviewDecision = 'approve' | 'reject' | 'request_changes';

/** `open` is SN-API-102's default: `submitted` and `changes_requested` together. */
export type QueueFilter =
  | 'open'
  | 'submitted'
  | 'changes_requested'
  | 'approved'
  | 'rejected'
  | 'all';

export type QueueApplicant = {
  accountId: string;
  displayName: string;
  /**
   * Null when the signed-in staff role may not read `identity.accounts` (only `admin` may); the
   * name and the application itself are always visible to the three reviewing roles.
   */
  email: string | null;
  instructorStatus: string | null;
};

export type PriorDecision = {
  revision: number;
  state: ApplicationState;
  decidedAt: string | null;
};

export type QueueApplication = {
  id: string;
  revision: number;
  state: ApplicationState;
  submittedAt: string;
  /** Hours in the current state, measured from the row's `updated_at` (F04's "age"). */
  ageHours: number;
  decidedAt: string | null;
  decisionReason: string | null;
  applicant: QueueApplicant;
  /** The application's submitted facts, so a reviewer can read them before deciding. */
  payload: ApplicationPayload;
  /** The account's earlier approved/rejected rows, newest first. */
  priorDecisions: PriorDecision[];
};
