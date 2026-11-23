export { applyAsInstructor } from './application/apply';
export type { ApplyOutcome } from './application/apply';
export { getMyApplication } from './application/status';
export type { MyApplicationOutcome } from './application/status';
export { readApplicationPayload, APPLICATION_LIMITS } from './application/validate-application';
export type { ApplicationFields } from './application/validate-application';
export type {
  ApplicationDetail,
  ApplicationPayload,
  ApplicationRecord,
  ApplicationState,
  ApplicantStatus,
} from './domain/application';
