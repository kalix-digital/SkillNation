import type { EnrolOutcome } from '../domain/enrolment';
import type { EnrolmentRepository } from '../ports/enrolment-repository';
import { postgresEnrolmentRepository } from '../adapters/postgres-enrolment-repository';

/**
 * POST /api/v1/courses/{slug}/enrol (SN-API-020, SN-FS-SM-F02).
 *
 * Enrolling twice returns the existing enrolment rather than an error: SN-FS-SM s7 and SN-TEST-061
 * both require idempotency, which takes precedence over the `already_enrolled` conflict listed in
 * SN-API-001 s4.2.
 */
export async function enrolInCourse(
  accountId: string,
  slug: string,
  repository: EnrolmentRepository = postgresEnrolmentRepository,
): Promise<EnrolOutcome> {
  const lookup = await repository.enrol(accountId, slug);

  switch (lookup.status) {
    case 'missing':
      return { ok: false, code: 'course_not_found' };
    case 'unpublished':
      return { ok: false, code: 'course_not_published' };
    case 'inactive_account':
      return { ok: false, code: 'account_inactive' };
    case 'email_unverified':
      return { ok: false, code: 'email_unverified' };
    case 'not_free':
      return { ok: false, code: 'entitlement_required' };
    default: {
      const progress = await repository.progressFor(accountId, lookup.courseId);
      return {
        ok: true,
        enrolmentId: lookup.enrolmentId,
        courseId: lookup.courseId,
        entitlement: { id: lookup.entitlementId, source: lookup.source, revokedAt: null },
        progress,
        alreadyEnrolled: lookup.alreadyEnrolled,
      };
    }
  }
}
