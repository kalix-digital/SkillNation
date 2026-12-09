import { postgresCatalogueRepository } from '../adapters/postgres-catalogue-repository';
import type { ReferralRequirement } from '../domain/course';

/**
 * SN-API-073's course half: the requirement card on a `free_referral` course. The threshold is
 * public; the caller's count and unlock state are their own, and null for a visitor with no session.
 */
export async function getReferralRequirement(
  courseId: string,
  accountId: string | null,
): Promise<ReferralRequirement | null> {
  return postgresCatalogueRepository.referralRequirement(courseId, accountId);
}
