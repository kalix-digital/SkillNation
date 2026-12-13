import type { ApplicationPayload, ApplicationRecord, ApplicantStatus } from '../domain/application';
import type { PublicInstructorProfile } from '../domain/public-profile';
import type { QueueApplication, QueueFilter, ReviewDecision } from '../domain/review';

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

/** The refusals `decide_application` and `revoke_instructor` share (SN-API-103, F12). */
export type StaffRefusal =
  | { status: 'unauthenticated' }
  | { status: 'forbidden' }
  | { status: 'not_found' }
  | { status: 'invalid_state' }
  | { status: 'validation_failed'; field: string };

export type DecideResult = { status: 'ok'; application: ApplicationRecord } | StaffRefusal;

export type RevokeResult = { status: 'ok'; coursesUnlisted: number } | StaffRefusal;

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
  /** GET /api/v1/admin/instructors/applications (SN-API-102, F04). Oldest first. */
  listApplications(actorId: string, query: { state: QueueFilter; limit: number }): Promise<QueueApplication[]>;
  /** POST /api/v1/admin/instructors/applications/{id}/decision (SN-API-103, F05). */
  decide(
    actorId: string,
    applicationId: string,
    decision: ReviewDecision,
    reason: string | null,
    correlationId: string,
  ): Promise<DecideResult>;
  /** GET /api/v1/instructors/{slug} (SN-API-015, F07): the public projection, or null. */
  publicProfile(slug: string): Promise<PublicInstructorProfile | null>;
  /**
   * Every approved profile, for the public directory. Each row is the same projection the profile
   * page reads, so an instructor with no published course is still listed.
   */
  publicProfiles(): Promise<PublicInstructorProfile[]>;
  /** POST /api/v1/admin/instructors/{accountId}/revoke (F12). Returns the unlisted course count. */
  revoke(
    actorId: string,
    accountId: string,
    reason: string,
    correlationId: string,
  ): Promise<RevokeResult>;
}
