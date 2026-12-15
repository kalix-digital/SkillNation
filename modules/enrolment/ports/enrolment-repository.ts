import type {
  DailyActivity,
  EnrolmentDetail,
  EnrolmentSource,
  EnrolmentSummary,
  Progress,
} from '../domain/enrolment';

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
  | {
      status: 'ok';
      courseId: string;
      enrolmentId: string;
      entitlementId: string;
      /** The entitlement's own source: `free` here, `purchase` for a paid course (P11-1 slice E). */
      source: EnrolmentSource;
      alreadyEnrolled: boolean;
    };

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
  /** Whether a live entitlement unlocks the course (P11-1 slice E), so the page can offer it. */
  entitled(accountId: string, courseId: string): Promise<boolean>;
  /** Lessons the learner finished on each day of the window, oldest first (P8-46). */
  dailyActivity(accountId: string, days: number): Promise<DailyActivity[]>;
}
