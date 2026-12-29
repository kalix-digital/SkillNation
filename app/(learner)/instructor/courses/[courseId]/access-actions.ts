'use server';

import { revalidatePath } from 'next/cache';
import { getPageActor } from '@/lib/auth/page-actor';
import { canAuthorCourses } from '@/lib/instructor/guard';
import {
  addCourseStudent,
  createCourseLink,
  removeCourseStudent,
  revokeCourseLink,
  setCourseVisibility,
} from '@/modules/private-courses';

export type AccessFormState = {
  ok: boolean;
  message: string;
  token?: string;
};

function editorPath(courseId: string): string {
  return `/instructor/courses/${courseId}`;
}

export async function setVisibilityAction(
  _previous: AccessFormState,
  formData: FormData,
): Promise<AccessFormState> {
  const courseId = String(formData.get('courseId') ?? '');
  const actor = await getPageActor();
  if (!actor) return { ok: false, message: 'Sign in to continue.' };
  if (!canAuthorCourses(actor)) return { ok: false, message: 'You cannot change this course.' };

  const result = await setCourseVisibility(actor.id, courseId, formData.get('visibility'));
  if (!result.ok) return { ok: false, message: result.message };

  revalidatePath(editorPath(courseId));
  const label =
    result.value === 'public'
      ? 'Course is in the public catalogue.'
      : result.value === 'link'
        ? 'Course is private. Only a learner with the share link can open it.'
        : 'Course is private. Only students on your list, with the share link, can join.';
  return { ok: true, message: label };
}

export async function createLinkAction(
  _previous: AccessFormState,
  formData: FormData,
): Promise<AccessFormState> {
  const courseId = String(formData.get('courseId') ?? '');
  const expiresRaw = String(formData.get('expiresAt') ?? '').trim();
  const actor = await getPageActor();
  if (!actor) return { ok: false, message: 'Sign in to continue.' };
  if (!canAuthorCourses(actor)) return { ok: false, message: 'You cannot change this course.' };

  const result = await createCourseLink(actor.id, courseId, expiresRaw || null);
  if (!result.ok) return { ok: false, message: result.message };

  revalidatePath(editorPath(courseId));
  return {
    ok: true,
    message:
      'New link made. Copy it now: the full link is shown only this once. Make a new link if you lose it.',
    token: result.value,
  };
}

export async function revokeLinkAction(
  _previous: AccessFormState,
  formData: FormData,
): Promise<AccessFormState> {
  const courseId = String(formData.get('courseId') ?? '');
  const actor = await getPageActor();
  if (!actor) return { ok: false, message: 'Sign in to continue.' };
  if (!canAuthorCourses(actor)) return { ok: false, message: 'You cannot change this course.' };

  const result = await revokeCourseLink(actor.id, courseId);
  if (!result.ok) return { ok: false, message: result.message };

  revalidatePath(editorPath(courseId));
  return { ok: true, message: 'The share link is off. Old links no longer work.' };
}

export async function addStudentAction(
  _previous: AccessFormState,
  formData: FormData,
): Promise<AccessFormState> {
  const courseId = String(formData.get('courseId') ?? '');
  const actor = await getPageActor();
  if (!actor) return { ok: false, message: 'Sign in to continue.' };
  if (!canAuthorCourses(actor)) return { ok: false, message: 'You cannot change this course.' };

  const result = await addCourseStudent(actor.id, courseId, {
    email: formData.get('email'),
    studentId: formData.get('studentId'),
  });
  if (!result.ok) return { ok: false, message: result.message };

  revalidatePath(editorPath(courseId));
  return {
    ok: true,
    message: result.value.studentId
      ? `${result.value.email} added (${result.value.studentId}).`
      : `${result.value.email} added. They can join as soon as they sign up with this email.`,
  };
}

export async function removeStudentAction(
  _previous: AccessFormState,
  formData: FormData,
): Promise<AccessFormState> {
  const courseId = String(formData.get('courseId') ?? '');
  const studentRowId = String(formData.get('studentRowId') ?? '');
  const actor = await getPageActor();
  if (!actor) return { ok: false, message: 'Sign in to continue.' };
  if (!canAuthorCourses(actor)) return { ok: false, message: 'You cannot change this course.' };

  const result = await removeCourseStudent(actor.id, courseId, studentRowId);
  if (!result.ok) return { ok: false, message: result.message };

  revalidatePath(editorPath(courseId));
  return {
    ok: true,
    message:
      result.value.enrolmentsCancelled > 0
        ? 'Student removed. Access is revoked and the enrolment is cancelled. Saved progress is kept.'
        : 'Student removed from the list.',
  };
}
