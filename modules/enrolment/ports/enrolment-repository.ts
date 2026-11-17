import type { EnrolmentDetail, EnrolmentSummary, Progress } from '../domain/enrolment';

export type EnrolRecord = {
  enrolmentId: string;
  entitlementId: string;
  alreadyEnrolled: boolean;
};

export type EnrolLookup =
  | { status: 'missing' }
  | { status: 'unpublished'; courseId: string }
  | { status: 'inactive_account' }
  | { status: 'email_unverified' }
  | { status: 'not_free'; courseId: string }
  | { status: 'ok'; courseId: string; enrolmentId: string; entitlementId: string; alreadyEnrolled: boolean };

export type ListEnrolmentsResult = {
  items: EnrolmentSummary[];
  nextCursor: string | null;
};

/** Persistence port (SN-SDD-001 s4). */
export interface EnrolmentRepository {
  /** Resolves the course and performs the atomic enrolment + entitlement write (SN-FS-SM-F02). */
  enrol(accountId: string, slug: string): Promise<EnrolLookup>;
  progressFor(accountId: string, courseId: string): Promise<Progress>;
  list(accountId: string, limit: number, cursor: string | null): Promise<ListEnrolmentsResult>;
  detail(accountId: string, courseId: string): Promise<EnrolmentDetail | null>;
  exists(accountId: string, courseId: string): Promise<boolean>;
}
