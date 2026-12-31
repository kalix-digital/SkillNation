import { describe, expect, it, vi } from 'vitest';
import * as application from '../../../modules/private-courses/application/private-courses';
import type { PrivateCourseRepository } from '../../../modules/private-courses/ports/private-course-repository';

const ACCOUNT = '00000000-0000-0000-0000-000000000001';
const COURSE = '11111111-1111-4111-8111-111111111111';
const ROW = '22222222-2222-4222-8222-222222222222';
const TOKEN = 'ABCD-EFGH-JKMN';

function repository(): PrivateCourseRepository & { [K in keyof PrivateCourseRepository]: ReturnType<typeof vi.fn> } {
  return {
    settings: vi.fn(),
    setVisibility: vi.fn(),
    createLink: vi.fn(),
    revokeLink: vi.fn(),
    addStudent: vi.fn(),
    removeStudent: vi.fn(),
    resolveLink: vi.fn(),
    join: vi.fn(),
    studentId: vi.fn(),
    setStudentHandle: vi.fn(),
  } as unknown as PrivateCourseRepository & { [K in keyof PrivateCourseRepository]: ReturnType<typeof vi.fn> };
}

describe('private course access use cases (P21-1)', () => {
  it('reads access settings for a valid course only', async () => {
    const repo = repository();
    await expect(application.getCourseAccessSettings(ACCOUNT, 'bad', repo)).resolves.toBeNull();
    expect(repo.settings).not.toHaveBeenCalled();

    const settings = { visibility: 'link', link: null, students: [] };
    repo.settings.mockResolvedValue(settings);
    await expect(application.getCourseAccessSettings(ACCOUNT, COURSE, repo)).resolves.toBe(settings);
  });

  it('validates visibility, expiry and errors for link changes', async () => {
    const repo = repository();
    await expect(application.setCourseVisibility(ACCOUNT, 'bad', 'public', repo)).resolves.toMatchObject({
      ok: false,
      code: 'not_found',
    });
    await expect(application.setCourseVisibility(ACCOUNT, COURSE, 'private', repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_visibility',
    });
    repo.setVisibility.mockResolvedValue('link');
    await expect(application.setCourseVisibility(ACCOUNT, COURSE, 'link', repo)).resolves.toEqual({
      ok: true,
      value: 'link',
    });

    await expect(application.createCourseLink(ACCOUNT, 'bad', null, repo)).resolves.toMatchObject({
      ok: false,
      code: 'not_found',
    });
    await expect(application.createCourseLink(ACCOUNT, COURSE, 'not a date', repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_input',
    });
    await expect(application.createCourseLink(ACCOUNT, COURSE, '2000-01-01T00:00:00Z', repo)).resolves.toMatchObject({
      ok: false,
      code: 'expiry_in_past',
    });
    repo.createLink.mockResolvedValue(TOKEN);
    await expect(application.createCourseLink(ACCOUNT, COURSE, null, repo)).resolves.toEqual({
      ok: true,
      value: TOKEN,
    });
    expect(repo.createLink).toHaveBeenCalledWith(ACCOUNT, COURSE, null);
    const future = new Date(Date.now() + 86_400_000).toISOString();
    await expect(application.createCourseLink(ACCOUNT, COURSE, future, repo)).resolves.toEqual({
      ok: true,
      value: TOKEN,
    });
    expect(repo.createLink).toHaveBeenLastCalledWith(ACCOUNT, COURSE, future);

    await expect(application.revokeCourseLink(ACCOUNT, COURSE, repo)).resolves.toEqual({ ok: true, value: true });
    await expect(application.revokeCourseLink(ACCOUNT, 'bad', repo)).resolves.toMatchObject({ ok: false, code: 'not_found' });
  });

  it('maps every database refusal message onto a use-case code', async () => {
    const repo = repository();
    const cases: [string, string][] = [
      ['invalid_visibility', 'invalid_visibility'],
      ['invalid_email', 'invalid_email'],
      ['student_not_found', 'student_not_found'],
      ['expiry_in_past', 'expiry_in_past'],
      ['forbidden', 'forbidden'],
      ['unauthenticated', 'unauthenticated'],
      ['anything else', 'not_found'],
    ];
    for (const [message, code] of cases) {
      repo.setVisibility.mockRejectedValueOnce(new Error(message));
      await expect(application.setCourseVisibility(ACCOUNT, COURSE, 'public', repo)).resolves.toMatchObject({
        ok: false,
        code,
      });
    }
    repo.setVisibility.mockRejectedValueOnce('not an error');
    await expect(application.setCourseVisibility(ACCOUNT, COURSE, 'public', repo)).resolves.toMatchObject({
      ok: false,
      code: 'not_found',
    });
  });

  it('adds students by handle or email and validates both inputs', async () => {
    const repo = repository();
    const student = { id: ROW, email: 'ada@example.com', studentId: '@ada' };
    repo.addStudent.mockResolvedValue(student);

    await expect(application.addCourseStudent(ACCOUNT, 'bad', { email: 'ada@example.com' }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'not_found',
    });
    await expect(application.addCourseStudent(ACCOUNT, COURSE, { studentId: 'bad handle' }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'student_not_found',
    });
    await expect(application.addCourseStudent(ACCOUNT, COURSE, { email: 'nope' }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_email',
    });
    await expect(application.addCourseStudent(ACCOUNT, COURSE, {}, repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_email',
    });

    await expect(application.addCourseStudent(ACCOUNT, COURSE, { studentId: '@ada' }, repo)).resolves.toEqual({
      ok: true,
      value: student,
    });
    expect(repo.addStudent).toHaveBeenLastCalledWith(ACCOUNT, COURSE, { studentId: '@ada' });
    await expect(application.addCourseStudent(ACCOUNT, COURSE, { email: ' ADA@Example.com ' }, repo)).resolves.toEqual({
      ok: true,
      value: student,
    });
    expect(repo.addStudent).toHaveBeenLastCalledWith(ACCOUNT, COURSE, { email: 'ada@example.com' });

    repo.addStudent.mockRejectedValueOnce(new Error('student_not_found'));
    await expect(application.addCourseStudent(ACCOUNT, COURSE, { email: 'ada@example.com' }, repo)).resolves.toMatchObject({
      ok: false,
      code: 'student_not_found',
    });
  });

  it('removes a student only with valid ids', async () => {
    const repo = repository();
    repo.removeStudent.mockResolvedValue({ entitlementsRevoked: 1, enrolmentsCancelled: 1 });
    await expect(application.removeCourseStudent(ACCOUNT, COURSE, 'bad', repo)).resolves.toMatchObject({
      ok: false,
      code: 'not_found',
    });
    await expect(application.removeCourseStudent(ACCOUNT, 'bad', ROW, repo)).resolves.toMatchObject({
      ok: false,
      code: 'not_found',
    });
    await expect(application.removeCourseStudent(ACCOUNT, COURSE, ROW, repo)).resolves.toEqual({
      ok: true,
      value: { entitlementsRevoked: 1, enrolmentsCancelled: 1 },
    });
    repo.removeStudent.mockRejectedValueOnce(new Error('forbidden'));
    await expect(application.removeCourseStudent(ACCOUNT, COURSE, ROW, repo)).resolves.toMatchObject({
      ok: false,
      code: 'forbidden',
    });
  });

  it('resolves and joins links with normalised tokens', async () => {
    const repo = repository();
    repo.resolveLink.mockResolvedValue({ courseId: COURSE });
    repo.join.mockResolvedValue({ ok: true, courseId: COURSE, alreadyEnrolled: false });

    await expect(application.getPrivateCourseByToken('bad', null, repo)).resolves.toBeNull();
    await expect(application.getPrivateCourseByToken(` ${TOKEN.toLowerCase()} `, ACCOUNT, repo)).resolves.toEqual({
      courseId: COURSE,
    });
    expect(repo.resolveLink).toHaveBeenCalledWith(TOKEN, ACCOUNT);

    await expect(application.joinPrivateCourse(ACCOUNT, null, repo)).resolves.toEqual({
      ok: false,
      code: 'link_not_active',
    });
    await expect(application.joinPrivateCourse(ACCOUNT, TOKEN, repo)).resolves.toEqual({
      ok: true,
      courseId: COURSE,
      alreadyEnrolled: false,
    });
    expect(repo.join).toHaveBeenCalledWith(ACCOUNT, TOKEN);
  });

  it('reads and sets the learner student handle', async () => {
    const repo = repository();
    repo.studentId.mockResolvedValue('@ada');
    await expect(application.getMyStudentId(ACCOUNT, repo)).resolves.toBe('@ada');

    repo.setStudentHandle.mockResolvedValue('@ada');
    await expect(application.setMyStudentHandle(ACCOUNT, 'bad handle', repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_input',
    });
    await expect(application.setMyStudentHandle(ACCOUNT, '@ada', repo)).resolves.toEqual({
      ok: true,
      value: '@ada',
    });
    expect(repo.setStudentHandle).toHaveBeenCalledWith(ACCOUNT, '@ada');

    const failures: [string, string][] = [
      ['handle_taken', 'invalid_input'],
      ['account_inactive', 'forbidden'],
      ['unauthenticated', 'unauthenticated'],
      ['invalid_handle', 'invalid_input'],
      ['other', 'invalid_input'],
    ];
    for (const [message, code] of failures) {
      repo.setStudentHandle.mockReset();
      repo.setStudentHandle.mockRejectedValueOnce(new Error(message));
      await expect(application.setMyStudentHandle(ACCOUNT, '@ada', repo)).resolves.toMatchObject({
        ok: false,
        code,
      });
    }
    repo.setStudentHandle.mockReset();
    repo.setStudentHandle.mockRejectedValueOnce('plain');
    await expect(application.setMyStudentHandle(ACCOUNT, '@ada', repo)).resolves.toMatchObject({
      ok: false,
      code: 'invalid_input',
    });
  });
});
