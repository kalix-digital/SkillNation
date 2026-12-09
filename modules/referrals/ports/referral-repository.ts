import type {
  CourseRequirement,
  Referral,
  ReferralAdminCourse,
  ReferralAdminUnlock,
  ReferralSignal,
  ReferralSummary,
  UnlockProgress,
} from '../domain/referrals';

/**
 * A refusal the database raised, translated from its message (SN-RFL-001 §4.9). Every guarded
 * function raises its own message, and a caller may only act on the code, not on the prose.
 */
export type ReferralRefusalCode =
  | 'unauthenticated'
  | 'forbidden'
  | 'not_found'
  | 'invalid_state'
  | 'invalid_threshold'
  | 'invalid_reason'
  | 'invalid_limit'
  | 'not_referral_course'
  | 'gating_one_way';

export type ReferralRefusal = { refused: ReferralRefusalCode };

export function isReferralRefusal(value: unknown): value is ReferralRefusal {
  return typeof value === 'object' && value !== null && 'refused' in value;
}

/** Persistence port (SN-SDD-001 §4). Every write goes through a guarded function, never DML. */
export interface ReferralRepository {
  /** SN-API-070: the caller's code is issued on this first call (F01). */
  summary(actorId: string): Promise<ReferralSummary | ReferralRefusal>;
  /** SN-API-072: the caller's attributions, newest first, keyed by their own id. */
  referrals(
    actorId: string,
    query: { limit: number; before: string | null },
  ): Promise<Referral[] | ReferralRefusal>;
  /** SN-API-073: the caller's progress toward every published `free_referral` course. */
  unlocks(actorId: string): Promise<UnlockProgress[] | ReferralRefusal>;
  /** F08: the course page's card, safe for a visitor with no session. */
  requirement(actorId: string | null, courseId: string): Promise<CourseRequirement | null>;
  /** SN-API-071: stores a click with hashed identifiers only. Says nothing about the code. */
  recordClick(input: {
    code: string;
    courseId: string | null;
    context: string | null;
    ipHash: string;
    userAgentHash: string;
  }): Promise<void>;
  /** F04: attributes a just-registered account, from the registration action only (D5). */
  attribute(
    referredAccountId: string,
    code: string,
    courseId: string | null,
  ): Promise<string | null>;
  /** F10: the per-course threshold override, 1–1000, on a `free_referral` course only. */
  setThreshold(
    actorId: string,
    courseId: string,
    threshold: number,
  ): Promise<{ courseId: string; threshold: number } | ReferralRefusal>;
  /** F11: converts the course to plain free, entitling the known previewers in one transaction. */
  setGating(
    actorId: string,
    courseId: string,
  ): Promise<{ courseId: string; entitlementsGranted: number } | ReferralRefusal>;
  /** F13/SN-BR-508: disqualifies an attribution, with the admin's reason. */
  disqualify(
    actorId: string,
    attributionId: string,
    reason: string,
  ): Promise<{ attributionId: string; state: 'disqualified' } | ReferralRefusal>;
  /** F13/SN-API-114: revokes an unlock and its entitlement. */
  revokeUnlock(
    actorId: string,
    unlockId: string,
    reason: string,
  ): Promise<{ unlockId: string } | ReferralRefusal>;
  /** F14: a manual `admin_grant` entitlement, with no unlock row. */
  grant(
    actorId: string,
    accountId: string,
    courseId: string,
    reason: string,
  ): Promise<{ entitlementId: string } | ReferralRefusal>;
  /** `/admin/referrals`: the fraud list, unreviewed first. */
  adminSignals(actorId: string, limit: number): Promise<ReferralSignal[] | ReferralRefusal>;
  /** `/admin/referrals`: the `free_referral` courses and their figures. */
  adminCourses(actorId: string): Promise<ReferralAdminCourse[] | ReferralRefusal>;
  /** `/admin/referrals`: the unlock rows SN-API-114 revokes. */
  adminUnlocks(actorId: string, limit: number): Promise<ReferralAdminUnlock[] | ReferralRefusal>;
}

/** Which refusal code the database's message means. */
export function refusalFrom(message: string): ReferralRefusalCode {
  const has = (needle: string): boolean => message.includes(needle);
  if (has('unauthenticated')) return 'unauthenticated';
  if (has('forbidden')) return 'forbidden';
  if (has('invalid_threshold')) return 'invalid_threshold';
  if (has('invalid_reason')) return 'invalid_reason';
  if (has('invalid_limit')) return 'invalid_limit';
  if (has('gating_cannot_be_reenabled')) return 'gating_one_way';
  if (has('threshold_requires_referral_course') || has('not_a_referral_course')) {
    return 'not_referral_course';
  }
  if (has('already_decided') || has('already_revoked')) return 'invalid_state';
  if (has('unknown_')) return 'not_found';
  return 'not_found';
}
