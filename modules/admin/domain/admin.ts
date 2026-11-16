export type AccountStatus = 'active' | 'suspended' | 'deactivated';
export type CourseLifecycle = 'draft' | 'submitted' | 'published' | 'unpublished' | 'archived';

export type AdminUser = {
  id: string;
  email: string;
  displayName: string | null;
  status: AccountStatus;
  roles: string[];
  emailVerified: boolean;
  createdAt: string;
  enrolments: number;
};

export type AdminCourse = {
  id: string;
  slug: string;
  title: string;
  lifecycle: CourseLifecycle;
  moderation: string;
  ownerType: string;
  publishedAt: string | null;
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
  | 'forbidden'
  | 'course_not_approved'
  | 'course_has_no_lessons'
  | 'invalid_transition';

export type AdminResult<T> = { ok: true; value: T } | { ok: false; code: AdminFailure; message?: string };
