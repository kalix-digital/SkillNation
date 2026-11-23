import type { ApplicationPayload, ApplicationRecord, ApplicantStatus } from '../domain/application';

/**
 * What the database says about a submission (SN-IAP-001 s5 B, SN-API-040).
 *
 * `submit_application` and `resubmit_application` raise their refusals as SQLSTATE + message, so
 * the adapter turns them back into these cases and the use case never parses prose.
 */
export type SubmitResult =
  | { status: 'ok'; application: ApplicationRecord }
  | { status: 'unauthenticated' }
  | { status: 'email_unverified' }
  | { status: 'account_inactive' }
  | { status: 'instructor_revoked' }
  | { status: 'already_instructor'; profileSlug: string | null }
  | { status: 'application_open' }
  | { status: 'cooling_period'; reapplyAfter: string | null }
  | { status: 'validation_failed'; field: string };

/** Persistence port (SN-SDD-001 s4). */
export interface InstructorRepository {
  /**
   * Submits a first application or resubmits the open `changes_requested` one. The adapter picks
   * the function from the row's own state, so the API has one endpoint (SN-API-040) and F02's
   * "only way an applicant changes an application" stays true.
   */
  submit(accountId: string, payload: ApplicationPayload): Promise<SubmitResult>;
  /** The applicant's own revisions plus the two configured figures, or null when none exist. */
  status(accountId: string): Promise<ApplicantStatus | null>;
}
