import type { ReferralAdminCourse, ReferralAdminUnlock, ReferralSignal } from '../domain/referrals';
import { postgresReferralRepository } from '../adapters/postgres-referral-repository';
import {
  isReferralRefusal,
  type ReferralRepository,
} from '../ports/referral-repository';
import { failure, failureFrom, type ReferralOutcome } from './failure';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validId(value: string, field: string): ReferralOutcome<string> {
  if (!UUID.test(value)) return failure('not_found', 'That record does not exist.', field);
  return { ok: true, value };
}

function validReason(value: string | null): ReferralOutcome<string> {
  const reason = (value ?? '').trim();
  if (reason.length < 3 || reason.length > 500) {
    return failure('invalid_reason', 'Give a reason between 3 and 500 characters.', 'reason');
  }
  return { ok: true, value: reason };
}

/** `/admin/referrals`: the fraud list, unreviewed first (F13, §9). */
export async function listReferralSignals(
  actorId: string,
  limit = 100,
  repository: ReferralRepository = postgresReferralRepository,
): Promise<ReferralOutcome<ReferralSignal[]>> {
  const result = await repository.adminSignals(actorId, limit);
  if (isReferralRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}

/** `/admin/referrals`: the `free_referral` courses whose threshold and gating an admin controls. */
export async function listReferralAdminCourses(
  actorId: string,
  repository: ReferralRepository = postgresReferralRepository,
): Promise<ReferralOutcome<ReferralAdminCourse[]>> {
  const result = await repository.adminCourses(actorId);
  if (isReferralRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}

/** `/admin/referrals`: the unlock rows SN-API-114's revocation acts on. */
export async function listReferralAdminUnlocks(
  actorId: string,
  limit = 100,
  repository: ReferralRepository = postgresReferralRepository,
): Promise<ReferralOutcome<ReferralAdminUnlock[]>> {
  const result = await repository.adminUnlocks(actorId, limit);
  if (isReferralRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}

/** F10: the per-course threshold override, 1–1000, on a `free_referral` course only. */
export async function setCourseThreshold(
  actorId: string,
  courseId: string,
  threshold: number | string | null,
  repository: ReferralRepository = postgresReferralRepository,
): Promise<ReferralOutcome<{ courseId: string; threshold: number }>> {
  const id = validId(courseId, 'courseId');
  if (!id.ok) return id;

  const value = typeof threshold === 'string' ? Number(threshold) : threshold;
  if (value === null || !Number.isInteger(value) || value < 1 || value > 1000) {
    return failure('invalid_threshold', 'Use a threshold between 1 and 1000.', 'threshold');
  }

  const result = await repository.setThreshold(actorId, id.value, value);
  if (isReferralRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}

/** F11: converts a `free_referral` course to plain free, entitling the previewers it knows. */
export async function disableReferralGating(
  actorId: string,
  courseId: string,
  repository: ReferralRepository = postgresReferralRepository,
): Promise<ReferralOutcome<{ courseId: string; entitlementsGranted: number }>> {
  const id = validId(courseId, 'courseId');
  if (!id.ok) return id;

  const result = await repository.setGating(actorId, id.value);
  if (isReferralRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}

/** F13/SN-BR-508: disqualifies an attribution; the count is derived and falls on its own. */
export async function disqualifyAttribution(
  actorId: string,
  attributionId: string,
  reason: string | null,
  repository: ReferralRepository = postgresReferralRepository,
): Promise<ReferralOutcome<{ attributionId: string; state: 'disqualified' }>> {
  const id = validId(attributionId, 'attributionId');
  if (!id.ok) return id;
  const text = validReason(reason);
  if (!text.ok) return text;

  const result = await repository.disqualify(actorId, id.value, text.value);
  if (isReferralRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}

/** F13/SN-API-114: revokes an unlock and the entitlement it granted. */
export async function revokeReferralUnlock(
  actorId: string,
  unlockId: string,
  reason: string | null,
  repository: ReferralRepository = postgresReferralRepository,
): Promise<ReferralOutcome<{ unlockId: string }>> {
  const id = validId(unlockId, 'unlockId');
  if (!id.ok) return id;
  const text = validReason(reason);
  if (!text.ok) return text;

  const result = await repository.revokeUnlock(actorId, id.value, text.value);
  if (isReferralRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}

/** F14: a manual `admin_grant` entitlement, with no unlock row. */
export async function grantReferralEntitlement(
  actorId: string,
  accountId: string,
  courseId: string,
  reason: string | null,
  repository: ReferralRepository = postgresReferralRepository,
): Promise<ReferralOutcome<{ entitlementId: string }>> {
  const account = validId(accountId, 'accountId');
  if (!account.ok) return account;
  const course = validId(courseId, 'courseId');
  if (!course.ok) return course;
  const text = validReason(reason);
  if (!text.ok) return text;

  const result = await repository.grant(actorId, account.value, course.value, text.value);
  if (isReferralRefusal(result)) return failureFrom(result);
  return { ok: true, value: result };
}
