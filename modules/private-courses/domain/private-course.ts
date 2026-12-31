/** Private course domain types (P21-1). Runtime checks live in modules/private-courses/rules.ts. */

export type CourseVisibility = 'public' | 'link' | 'list';

export type CourseLinkState = {
  active: boolean;
  expiresAt: string | null;
  createdAt: string | null;
  rotatedAt: string | null;
};

export type CourseStudentRow = {
  id: string;
  email: string;
  studentId: string | null;
  accountId: string | null;
  joined: boolean;
  status: 'active' | 'completed' | 'cancelled' | 'invited';
  percent: number;
};

export type CourseAccessSettings = {
  visibility: CourseVisibility;
  link: CourseLinkState | null;
  students: CourseStudentRow[];
};

export type PrivateCourseInfo = {
  courseId: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  level: string;
  accessType: 'free' | 'paid' | 'free_referral';
  priceMinor: number;
  currency: string;
  thumbnailPath: string | null;
  categorySlug: string;
  categoryName: string;
  instructorName: string | null;
  visibility: CourseVisibility;
  totalLessons: number;
  durationSeconds: number;
  listedForCaller: boolean;
  hasEntitlement: boolean;
  alreadyEnrolled: boolean;
};

export type CourseAccessFailureCode =
  | 'not_found'
  | 'forbidden'
  | 'invalid_input'
  | 'invalid_visibility'
  | 'invalid_email'
  | 'student_not_found'
  | 'expiry_in_past'
  | 'unauthenticated';

export type CourseAccessResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: CourseAccessFailureCode; message: string };

export type JoinFailureCode =
  | 'link_not_active'
  | 'course_not_published'
  | 'not_on_list'
  | 'payment_required'
  | 'entitlement_required'
  | 'account_inactive'
  | 'email_unverified'
  | 'unauthenticated';

export type JoinResult =
  | { ok: true; courseId: string; alreadyEnrolled: boolean }
  | { ok: false; code: JoinFailureCode };
