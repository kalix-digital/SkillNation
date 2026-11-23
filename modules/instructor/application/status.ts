import type { ApplicantStatus } from '../domain/application';
import type { InstructorRepository } from '../ports/instructor-repository';
import { postgresInstructorRepository } from '../adapters/postgres-instructor-repository';

/**
 * GET /api/v1/instructor/applications/me (SN-API-041, SN-FS-IM-F03).
 *
 * Returns the applicant's own revisions only — RLS scopes the read to `auth.uid()` — with the
 * response time from `admin.settings` and, after a rejection, the instant the cooling period ends.
 * An account that has never applied answers `not_found` rather than an empty history.
 */
export type MyApplicationOutcome =
  | { ok: true; value: ApplicantStatus }
  | { ok: false; code: 'not_found' };

export async function getMyApplication(
  accountId: string,
  repository: InstructorRepository = postgresInstructorRepository,
): Promise<MyApplicationOutcome> {
  const status = await repository.status(accountId);
  if (!status) return { ok: false, code: 'not_found' };
  return { ok: true, value: status };
}
