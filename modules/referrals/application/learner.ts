import type { Referral, ReferralSummary, UnlockProgress } from '../domain/referrals';
import { postgresReferralRepository } from '../adapters/postgres-referral-repository';
import { isReferralRefusal, type ReferralRepository } from '../ports/referral-repository';
import { failure, failureFrom, type ReferralOutcome } from './failure';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ReferralPage = { referrals: Referral[]; nextCursor: string | null };

/** SN-API-070 / F09: the code and the four counts. The first read issues the code (F01). */
export async function getMyReferralSummary(
  actorId: string,
  repository: ReferralRepository = postgresReferralRepository,
): Promise<ReferralOutcome<ReferralSummary>> {
  const result = await repository.summary(actorId);
  if (isReferralRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}

/**
 * SN-API-072: the caller's attributions, newest first, keyed by their own id. A cursor that is not
 * one of the caller's rows yields an empty page, so an id is never a probe.
 */
export async function listMyReferrals(
  actorId: string,
  query: { limit: number | null; cursor: string | null },
  repository: ReferralRepository = postgresReferralRepository,
): Promise<ReferralOutcome<ReferralPage>> {
  const limit = query.limit === null ? 50 : query.limit;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return failure('invalid_limit', 'Use 1–100.', 'limit');
  }

  const raw = (query.cursor ?? '').trim();
  if (raw !== '' && !UUID.test(raw)) {
    return failure('not_found', 'Use the cursor from the previous page.', 'cursor');
  }

  const result = await repository.referrals(actorId, {
    limit,
    before: raw === '' ? null : raw,
  });
  if (isReferralRefusal(result)) return failureFrom(result);

  const nextCursor = result.length === limit ? (result[result.length - 1]?.id ?? null) : null;
  return { ok: true, value: { referrals: result, nextCursor } };
}

/** SN-API-073 / F09: one row per published `free_referral` course, with what is left to unlock it. */
export async function listMyUnlocks(
  actorId: string,
  repository: ReferralRepository = postgresReferralRepository,
): Promise<ReferralOutcome<UnlockProgress[]>> {
  const result = await repository.unlocks(actorId);
  if (isReferralRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}
