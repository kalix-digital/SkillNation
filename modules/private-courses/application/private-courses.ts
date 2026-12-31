import {
  normalizeEmail,
  normalizeLinkToken,
  normalizeStudentHandle,
  normalizeStudentId,
  isCourseVisibility,
} from '../rules';
import type {
  CourseAccessResult,
  CourseAccessSettings,
  CourseVisibility,
  JoinResult,
  PrivateCourseInfo,
} from '../domain/private-course';
import type { PrivateCourseRepository } from '../ports/private-course-repository';
import { postgresPrivateCourseRepository } from '../adapters/postgres-private-course-repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail<T>(code: string, message: string): CourseAccessResult<T> {
  return { ok: false, code: code as never, message };
}

function accessFailure(error: unknown): CourseAccessResult<never> {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('invalid_visibility')) {
    return fail('invalid_visibility', 'Choose public, link or list.');
  }
  if (message.includes('invalid_email')) {
    return fail('invalid_email', 'Enter a valid student email address or a student ID.');
  }
  if (message.includes('student_not_found')) {
    return fail('student_not_found', 'No student has that ID. Check the ID and try again.');
  }
  if (message.includes('expiry_in_past')) {
    return fail('expiry_in_past', 'The end date must be in the future.');
  }
  if (message.includes('forbidden')) {
    return fail('forbidden', 'You cannot change access for this course.');
  }
  if (message.includes('unauthenticated')) {
    return fail('unauthenticated', 'Sign in to continue.');
  }
  return fail('not_found', 'That course was not found.');
}

export async function getCourseAccessSettings(
  accountId: string,
  courseId: string,
  repository: PrivateCourseRepository = postgresPrivateCourseRepository,
): Promise<CourseAccessSettings | null> {
  if (!UUID.test(courseId)) return null;
  return repository.settings(accountId, courseId);
}

export async function setCourseVisibility(
  accountId: string,
  courseId: string,
  visibility: unknown,
  repository: PrivateCourseRepository = postgresPrivateCourseRepository,
): Promise<CourseAccessResult<CourseVisibility>> {
  if (!UUID.test(courseId)) return fail('not_found', 'That course was not found.');
  if (!isCourseVisibility(visibility)) return fail('invalid_visibility', 'Choose public, link or list.');
  try {
    const saved = await repository.setVisibility(accountId, courseId, visibility);
    return { ok: true, value: saved };
  } catch (error) {
    return accessFailure(error);
  }
}

export async function createCourseLink(
  accountId: string,
  courseId: string,
  expiresAt: string | null,
  repository: PrivateCourseRepository = postgresPrivateCourseRepository,
): Promise<CourseAccessResult<string>> {
  if (!UUID.test(courseId)) return fail('not_found', 'That course was not found.');
  let iso: string | null = null;
  if (expiresAt) {
    const when = new Date(expiresAt);
    if (Number.isNaN(when.getTime())) return fail('invalid_input', 'Enter a valid end date, or leave it empty.');
    if (when.getTime() <= Date.now()) return fail('expiry_in_past', 'The end date must be in the future.');
    iso = when.toISOString();
  }
  try {
    return { ok: true, value: await repository.createLink(accountId, courseId, iso) };
  } catch (error) {
    return accessFailure(error);
  }
}

export async function revokeCourseLink(
  accountId: string,
  courseId: string,
  repository: PrivateCourseRepository = postgresPrivateCourseRepository,
): Promise<CourseAccessResult<true>> {
  if (!UUID.test(courseId)) return fail('not_found', 'That course was not found.');
  try {
    await repository.revokeLink(accountId, courseId);
    return { ok: true, value: true };
  } catch (error) {
    return accessFailure(error);
  }
}

export async function addCourseStudent(
  accountId: string,
  courseId: string,
  input: { email?: unknown; studentId?: unknown },
  repository: PrivateCourseRepository = postgresPrivateCourseRepository,
): Promise<CourseAccessResult<{ id: string; email: string; studentId: string | null }>> {
  if (!UUID.test(courseId)) return fail('not_found', 'That course was not found.');

  const rawEmail = typeof input.email === 'string' ? input.email.trim() : '';
  const rawStudentId = typeof input.studentId === 'string' ? input.studentId.trim() : '';

  if (rawStudentId) {
    const studentId = normalizeStudentId(rawStudentId);
    if (!studentId) {
      return fail('student_not_found', 'Student IDs look like @amaka. Check the ID and try again.');
    }
    try {
      return { ok: true, value: await repository.addStudent(accountId, courseId, { studentId }) };
    } catch (error) {
      return accessFailure(error);
    }
  }

  const email = normalizeEmail(rawEmail);
  if (!email) return fail('invalid_email', 'Enter a valid student email address or a student ID.');
  try {
    return { ok: true, value: await repository.addStudent(accountId, courseId, { email }) };
  } catch (error) {
    return accessFailure(error);
  }
}

export async function removeCourseStudent(
  accountId: string,
  courseId: string,
  studentRowId: string,
  repository: PrivateCourseRepository = postgresPrivateCourseRepository,
): Promise<CourseAccessResult<{ entitlementsRevoked: number; enrolmentsCancelled: number }>> {
  if (!UUID.test(courseId) || !UUID.test(studentRowId)) {
    return fail('not_found', 'That student is not on the list.');
  }
  try {
    return { ok: true, value: await repository.removeStudent(accountId, courseId, studentRowId) };
  } catch (error) {
    return accessFailure(error);
  }
}

export async function getPrivateCourseByToken(
  token: unknown,
  accountId: string | null,
  repository: PrivateCourseRepository = postgresPrivateCourseRepository,
): Promise<PrivateCourseInfo | null> {
  const normalized = normalizeLinkToken(token);
  if (!normalized) return null;
  return repository.resolveLink(normalized, accountId);
}

export async function joinPrivateCourse(
  accountId: string,
  token: unknown,
  repository: PrivateCourseRepository = postgresPrivateCourseRepository,
): Promise<JoinResult> {
  const normalized = normalizeLinkToken(token);
  if (!normalized) return { ok: false, code: 'link_not_active' };
  return repository.join(accountId, normalized);
}

/** The learner's own permanent student ID (P21-1). Shown on the dashboard and profile. */
export async function getMyStudentId(
  accountId: string,
  repository: PrivateCourseRepository = postgresPrivateCourseRepository,
): Promise<string | null> {
  return repository.studentId(accountId);
}

/** Set the learner's own student handle, such as @amaka (P21-1). */
export async function setMyStudentHandle(
  accountId: string,
  handle: unknown,
  repository: PrivateCourseRepository = postgresPrivateCourseRepository,
): Promise<CourseAccessResult<string>> {
  const normalized = normalizeStudentHandle(handle);
  if (!normalized) {
    return fail(
      'invalid_input',
      'Choose a handle of 3 to 20 letters, numbers or underscores, starting with a letter.',
    );
  }
  try {
    return { ok: true, value: await repository.setStudentHandle(accountId, normalized) };
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.includes('handle_taken')) {
      return fail('invalid_input', 'That handle is already taken. Try another one.');
    }
    if (message.includes('account_inactive')) {
      return fail('forbidden', 'Your account is not active.');
    }
    if (message.includes('unauthenticated')) {
      return fail('unauthenticated', 'Sign in to continue.');
    }
    if (message.includes('invalid_handle')) {
      return fail(
        'invalid_input',
        'Choose a handle of 3 to 20 letters, numbers or underscores, starting with a letter.',
      );
    }
    return fail('invalid_input', 'Could not save your student ID. Try again.');
  }
}
