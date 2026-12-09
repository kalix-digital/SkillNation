/**
 * SN-FS-REF-001 F01–F14 and SN-RFL-001 §4.6–§4.10: what a referral is.
 *
 * Declarations only. Every figure comes from the guarded functions in `supabase/migrations`
 * (`referral.my_summary`, `my_unlocks`, `admin_signals` and the rest), proven by
 * `supabase/tests/referral.sql`; this module translates them for the routes and the two consoles.
 */

/** §8's four states. A disqualification moves one way; a revocation is an admin act. */
export type AttributionState = 'pending' | 'qualified' | 'disqualified' | 'revoked';

/** §9's four observations. A signal is never a punishment (D11). */
export type SignalName =
  | 'same_network_cluster'
  | 'disposable_domain'
  | 'burst_signups'
  | 'no_activity';

/** SN-API-070: the caller's code and their four counts. */
export type ReferralSummary = {
  code: string;
  clickCount: number;
  registrationCount: number;
  qualifiedCount: number;
  unlockCount: number;
};

/** SN-API-072: one attribution as its referrer reads it. */
export type Referral = {
  id: string;
  courseId: string | null;
  courseSlug: string | null;
  courseTitle: string | null;
  state: AttributionState;
  qualifiedAt: string | null;
  createdAt: string;
};

/** SN-API-073: one `free_referral` course and the caller's progress toward it. */
export type UnlockProgress = {
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  threshold: number;
  qualifiedCount: number;
  remaining: number;
  unlocked: boolean;
  unlockedAt: string | null;
};

/** F08/the course page's card: the threshold and the caller's own figures. */
export type CourseRequirement = {
  threshold: number;
  qualifiedCount: number;
  remaining: number;
  unlocked: boolean;
};

/** `/admin/referrals`' fraud list: one signal with the attribution it belongs to. */
export type ReferralSignal = {
  id: string;
  attributionId: string;
  signal: SignalName;
  detail: Record<string, unknown>;
  createdAt: string;
  reviewedAt: string | null;
  attributionState: AttributionState;
  referrerName: string;
  referrerEmail: string;
  referredName: string;
  referredEmail: string;
  courseId: string | null;
  courseSlug: string | null;
  courseTitle: string | null;
};

/** `/admin/referrals`' threshold and gating list. */
export type ReferralAdminCourse = {
  courseId: string;
  slug: string;
  title: string;
  accessType: string;
  threshold: number;
  qualifiedTotal: number;
  unlockTotal: number;
};

/** `/admin/referrals`' revoke list: SN-API-114's own rows. */
export type ReferralAdminUnlock = {
  unlockId: string;
  referrerAccountId: string;
  referrerName: string;
  referrerEmail: string;
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  threshold: number;
  qualifiedCount: number;
  createdAt: string;
  revokedAt: string | null;
  revocationReason: string | null;
};

/** SN-API-071: what a link visit sends. The code is validated server-side; this is never trusted. */
export type ClickInput = {
  code: string;
  courseId: string | null;
  context: string | null;
  ipHash: string | null;
  userAgentHash: string | null;
};
