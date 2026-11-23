/**
 * Instructor application types (SN-MOD-006 s4, SN-FS-IM-001 F01/F03/F13).
 *
 * Declarations only — the state machine and the §7 limits are enforced by
 * `instructor.submit_application` / `resubmit_application` in the database, and the payload is
 * mirrored in TypeScript by `modules/instructor/application/validate-application.ts` so the caller
 * gets a field-level answer without a round trip.
 */

export type ApplicationState = 'submitted' | 'changes_requested' | 'approved' | 'rejected';

/** The four facts SN-MOD-006 s7 asks the applicant for; nothing here is reviewer-controlled. */
export type ApplicationPayload = {
  expertise: string[];
  biography: string;
  portfolioLinks: string[];
  identityReference: string;
};

/** One application revision as the applicant and the queue see it. */
export type ApplicationRecord = {
  id: string;
  revision: number;
  state: ApplicationState;
  submittedAt: string;
  updatedAt: string;
  decidedAt: string | null;
  decisionReason: string | null;
};

export type ApplicationDetail = ApplicationRecord & { payload: ApplicationPayload };

/** GET /api/v1/instructor/applications/me (SN-API-041, F03). */
export type ApplicantStatus = {
  /** The open or most recent application, or null when the account has never applied. */
  application: ApplicationDetail | null;
  /** Every revision for this account, newest first (F03/F04). */
  history: ApplicationRecord[];
  expectedResponseDays: number;
  /** ISO instant after which a rejected applicant may apply again, or null when not blocked. */
  reapplyAfter: string | null;
  /** The public slug once an application is approved (F06), so the status page can link the profile. */
  profileSlug: string | null;
};
