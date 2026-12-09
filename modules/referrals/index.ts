export { getMyReferralSummary, listMyReferrals, listMyUnlocks } from './application/learner';
export type { ReferralPage } from './application/learner';
export { recordReferralClick, isCodeShaped } from './application/click';
export type { ClickRequest } from './application/click';
export { attributeRegistration } from './application/registration';
export {
  disqualifyAttribution,
  disableReferralGating,
  grantReferralEntitlement,
  listReferralAdminCourses,
  listReferralAdminUnlocks,
  listReferralSignals,
  revokeReferralUnlock,
  setCourseThreshold,
} from './application/admin';
export type { ReferralFailure, ReferralOutcome } from './application/failure';
export type {
  AttributionState,
  ClickInput,
  CourseRequirement,
  Referral,
  ReferralAdminCourse,
  ReferralAdminUnlock,
  ReferralSignal,
  ReferralSummary,
  SignalName,
  UnlockProgress,
} from './domain/referrals';
export { postgresReferralRepository } from './adapters/postgres-referral-repository';
export { isReferralRefusal } from './ports/referral-repository';
export type {
  ReferralRefusal,
  ReferralRefusalCode,
  ReferralRepository,
} from './ports/referral-repository';
