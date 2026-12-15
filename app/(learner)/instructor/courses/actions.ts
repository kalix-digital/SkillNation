'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { Actor } from '@/lib/auth/actor';
import { getPageActor } from '@/lib/auth/page-actor';
import { canAuthorCourses } from '@/lib/instructor/guard';
import {
  addChapter,
  addLesson,
  createInstructorCourse,
  deleteChapter,
  deleteLesson,
  moveChapter,
  renameChapter,
} from '@/modules/authoring';
import { submitCourse } from '@/modules/moderation';

/**
 * The instructor editor's non-autosave operations: creating a draft and the structural changes
 * (F03/F04). SN-API-001 defines no endpoints for chapter or lesson deletion, so those are server
 * actions on the same use cases the API routes call — the same pattern the admin console uses.
 * Metadata and lesson content do not pass through here: they autosave (F11).
 */

function lines(value: FormDataEntryValue | null): string {
  return String(value ?? '').trim();
}

function editorHref(courseId: string, params: Record<string, string>): string {
  return `/instructor/courses/${courseId}?${new URLSearchParams(params).toString()}`;
}

async function approvedActor(next: string): Promise<Actor> {
  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (!canAuthorCourses(actor)) redirect('/instructor?error=forbidden');
  return actor;
}

function failure(result: { code: string; message?: string }): string {
  return result.message ?? result.code;
}

/** SN-FS-CM-F01's R2 half (SN-API-043). */
export async function createOwnedCourse(formData: FormData): Promise<void> {
  const actor = await approvedActor('/instructor/courses/new');

  const result = await createInstructorCourse(actor.id, {
    title: formData.get('title'),
    categoryId: formData.get('categoryId'),
    level: formData.get('level'),
    language: formData.get('language'),
    quizEnabled: formData.get('quizEnabled') === 'on',
    certificateEnabled: formData.get('certificateEnabled') === 'on',
    certificateRequiresQuiz: formData.get('certificateRequiresQuiz') === 'on',
  });

  if (!result.ok) {
    redirect(`/instructor/courses/new?error=${encodeURIComponent(failure(result))}`);
  }

  revalidatePath('/instructor/courses');
  redirect(editorHref(result.value.id, { ok: 'Draft created' }));
}

/**
 * SN-FS-CM-F13 from the editor (SN-API-049). The function runs the F12 checklist against the rows, so
 * the page's own readiness list is the explanation, not the gate: a submission that slips past it is
 * refused with the item's id in `fields`.
 */
export async function submitOwnedCourse(formData: FormData): Promise<void> {
  const courseId = String(formData.get('courseId') ?? '');
  const actor = await approvedActor(`/instructor/courses/${courseId}`);

  const result = await submitCourse(actor.id, courseId);

  revalidatePath(`/instructor/courses/${courseId}`);
  revalidatePath('/instructor/courses');
  revalidatePath('/admin/courses');
  redirect(
    editorHref(
      courseId,
      result.ok
        ? { ok: 'Submitted for review' }
        : result.code === 'not_ready'
          ? { error: Object.values(result.fields)[0] ?? 'Finish the checklist before submitting.' }
          : { error: result.message },
    ),
  );
}

/** SN-FS-CM-F03: add a chapter (SN-API-045). */
export async function addOwnedChapter(formData: FormData): Promise<void> {
  const courseId = String(formData.get('courseId') ?? '');
  const actor = await approvedActor(`/instructor/courses/${courseId}`);

  const result = await addChapter(actor.id, courseId, { title: formData.get('title') });

  revalidatePath(`/instructor/courses/${courseId}`);
  redirect(
    editorHref(courseId, result.ok ? { ok: 'Chapter added' } : { error: failure(result) }),
  );
}

/** SN-FS-CM-F03: rename a chapter. */
export async function renameOwnedChapter(formData: FormData): Promise<void> {
  const courseId = String(formData.get('courseId') ?? '');
  const chapterId = String(formData.get('chapterId') ?? '');
  const actor = await approvedActor(`/instructor/courses/${courseId}`);

  const result = await renameChapter(actor.id, courseId, chapterId, { title: formData.get('title') });

  revalidatePath(`/instructor/courses/${courseId}`);
  redirect(
    editorHref(courseId, result.ok ? { ok: 'Chapter renamed' } : { error: failure(result) }),
  );
}

/** SN-FS-CM-F03: move a chapter one step (SN-API-046). */
export async function moveOwnedChapter(formData: FormData): Promise<void> {
  const courseId = String(formData.get('courseId') ?? '');
  const chapterId = String(formData.get('chapterId') ?? '');
  const actor = await approvedActor(`/instructor/courses/${courseId}`);

  const result = await moveChapter(actor.id, courseId, chapterId, {
    direction: formData.get('direction'),
  });

  revalidatePath(`/instructor/courses/${courseId}`);
  redirect(editorHref(courseId, result.ok ? { ok: 'Chapter moved' } : { error: failure(result) }));
}

/** SN-FS-CM-F03: delete a chapter and its lessons, draft only. */
export async function removeOwnedChapter(formData: FormData): Promise<void> {
  const courseId = String(formData.get('courseId') ?? '');
  const chapterId = String(formData.get('chapterId') ?? '');
  const actor = await approvedActor(`/instructor/courses/${courseId}`);

  if (lines(formData.get('confirm')).toLowerCase() !== 'delete') {
    redirect(editorHref(courseId, { error: 'Type delete to confirm.' }));
  }

  const result = await deleteChapter(actor.id, courseId, chapterId);

  revalidatePath(`/instructor/courses/${courseId}`);
  redirect(
    editorHref(courseId, result.ok ? { ok: 'Chapter deleted' } : { error: failure(result) }),
  );
}

/** SN-FS-CM-F04: add a lesson to an owned chapter (SN-API-047). */
export async function addOwnedLesson(formData: FormData): Promise<void> {
  const courseId = String(formData.get('courseId') ?? '');
  const chapterId = String(formData.get('chapterId') ?? '');
  const actor = await approvedActor(`/instructor/courses/${courseId}`);

  const result = await addLesson(actor.id, courseId, chapterId, {
    title: formData.get('title'),
    type: formData.get('type'),
    body: formData.get('body'),
    mediaUrl: formData.get('mediaUrl'),
    durationSeconds: formData.get('durationSeconds'),
    imageUrl: formData.get('imageUrl'),
    resourceUrl: formData.get('resourceUrl'),
    resourceName: formData.get('resourceName'),
    audioUrl: formData.get('audioUrl'),
  });

  revalidatePath(`/instructor/courses/${courseId}`);
  redirect(editorHref(courseId, result.ok ? { ok: 'Lesson added' } : { error: failure(result) }));
}

/** SN-FS-CM-F04: delete a lesson, draft only. */
export async function removeOwnedLesson(formData: FormData): Promise<void> {
  const courseId = String(formData.get('courseId') ?? '');
  const lessonId = String(formData.get('lessonId') ?? '');
  const actor = await approvedActor(`/instructor/courses/${courseId}`);

  if (lines(formData.get('confirm')).toLowerCase() !== 'delete') {
    redirect(editorHref(courseId, { error: 'Type delete to confirm.' }));
  }

  const result = await deleteLesson(actor.id, courseId, lessonId);

  revalidatePath(`/instructor/courses/${courseId}`);
  redirect(editorHref(courseId, result.ok ? { ok: 'Lesson deleted' } : { error: failure(result) }));
}
