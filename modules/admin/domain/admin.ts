export type AccountStatus = 'active' | 'suspended' | 'deactivated';
export type CourseLifecycle = 'draft' | 'submitted' | 'published' | 'unpublished' | 'archived';

export type AdminUser = {
  id: string;
  email: string;
  displayName: string | null;
  status: AccountStatus;
  roles: string[];
  enrolments: number;
};

export type AdminCourse = {
  id: string;
  slug: string;
  title: string;
  lifecycle: CourseLifecycle;
  moderation: string;
  ownerType: string;
  lessonCount: number;
  enrolments: number;
};

export type AdminCategory = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  position: number;
  isActive: boolean;
  courseCount: number;
};

export type AuditEntry = {
  id: string;
  action: string;
  targetType: string;
  targetId: string | null;
  actorEmail: string | null;
  createdAt: string;
  before: unknown;
  after: unknown;
};

export type AdminFailure =
  | 'not_found'
  | 'conflict'
  | 'validation_failed'
  | 'course_not_approved'
  | 'course_has_no_lessons'
  | 'invalid_transition';

export type AdminResult<T> = { ok: true; value: T } | { ok: false; code: AdminFailure; message?: string };

export type OperationalPeriod = {
  registrations: number;
  enrolments: number;
  completions: number;
};

/** Basic operational reporting (SN-FR-148, SN-FR-151 R1): source-table counts for the admin console. */
export type OperationalMetrics = {
  totals: {
    accounts: number;
    enrolments: number;
    completions: number;
  };
  last7Days: OperationalPeriod;
  last30Days: OperationalPeriod;
};
