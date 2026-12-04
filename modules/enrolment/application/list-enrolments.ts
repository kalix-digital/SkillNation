import type { EnrolmentDetail } from '../domain/enrolment';
import type { ListEnrolmentsResult } from '../ports/enrolment-repository';
import { postgresEnrolmentRepository } from '../adapters/postgres-enrolment-repository';

/** GET /api/v1/me/enrolments (SN-API-021). Ordered by last activity for the dashboard. */
export async function listMyEnrolments(
  accountId: string,
  options: { limit?: string | null; cursor?: string | null } = {},
): Promise<{ result: ListEnrolmentsResult; error?: { field: string; message: string } }> {
  const limit = Number(options.limit ?? 20);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    return {
      result: { items: [], nextCursor: null },
      error: { field: 'limit', message: 'Use 1–50.' },
    };
  }

  return {
    result: await postgresEnrolmentRepository.list(accountId, limit, options.cursor ?? null),
  };
}

/**
 * Whether a live entitlement unlocks the course (P11-1 slice E). The course page asks before it
 * offers a purchase, so an entitled learner is never sent to buy what they already own.
 */
export async function hasEntitlement(
  accountId: string,
  courseId: string,
): Promise<boolean> {
  return postgresEnrolmentRepository.entitled(accountId, courseId);
}

/** GET /api/v1/me/enrolments/{courseId} (SN-API-022). */
export async function getMyEnrolment(
  accountId: string,
  courseId: string,
): Promise<EnrolmentDetail | null> {
  return postgresEnrolmentRepository.detail(accountId, courseId);
}
