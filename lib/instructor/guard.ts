import type { Actor } from '@/lib/auth/actor';
import { fail, failFor } from '@/lib/http/response';

/**
 * Instructor authoring is a capability of an approved profile (SN-FS-IM-F01/F06, SN-SEC-003 s4's
 * `course.author_own`). The database enforces the same fact in `courses_instructor_insert` and in
 * `identity.can_author_course`, so this is the answer the surface can explain, not the only barrier.
 */
export function canAuthorCourses(actor: Actor | null): actor is Actor {
  return actor !== null && actor.instructorStatus === 'approved';
}

/**
 * The instructor dashboard is for approved instructors and the Super Administrator only. An
 * aspirant stays on the application onboarding until an administrator approves the application;
 * every other account never sees the portal shell or its pages.
 */
export function canUseInstructorDashboard(actor: Actor | null): actor is Actor {
  return (
    actor !== null &&
    (actor.instructorStatus === 'approved' || actor.roles.includes('super_admin'))
  );
}

/** Authoring refusals, with `not_approved` narrowed to its own 403 rather than a 422. */
export function authoringFailure(failure: { code: string; message?: string }): Response {
  if (failure.code === 'not_approved') {
    return fail(403, 'instructor_not_approved', failure.message ?? 'Instructor access is not active.');
  }
  return failFor(failure);
}
