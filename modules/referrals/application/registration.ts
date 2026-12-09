import { postgresReferralRepository } from '../adapters/postgres-referral-repository';
import type { ReferralRepository } from '../ports/referral-repository';
import { isCodeShaped } from './click';

/**
 * F04 / D5: attribute a registration that arrived through a link.
 *
 * The account already exists when this runs, and having no session yet is exactly why it runs on
 * the owner connection through the internal `referral.attribute` (the session-based
 * `referral.claim` cannot act before the provider confirms the address). A refusal is swallowed by
 * contract: a referral that cannot be written must never cost the learner their account, so the
 * caller gets `null` and the registration stands.
 */
export async function attributeRegistration(
  referredAccountId: string,
  code: string | null,
  courseId: string | null,
  repository: ReferralRepository = postgresReferralRepository,
): Promise<string | null> {
  const normalised = (code ?? '').trim().toUpperCase();
  if (!isCodeShaped(normalised) || referredAccountId === '') return null;

  return repository.attribute(referredAccountId, normalised, courseId);
}
