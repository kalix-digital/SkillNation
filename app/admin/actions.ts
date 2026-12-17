'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  canAccess,
  canAuthor,
  canDecide,
  canFinanceRefunds,
  canFinanceWithdrawals,
  canModerate,
  canPublish,
  canRevokeInstructor,
  canSwitchAboutSource,
  canSwitchAcademyVisibility,
  canSwitchLibraryVisibility,
  canSwitchToolsVisibility,
  canWrite,
} from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import {
  assignCategoryAcademy,
  createAcademy,
  createCategory,
  listAcademies,
  reorderAcademies,
  setAcademyActive,
  setAcademyVisibility,
  setCourseLifecycle,
  setUserStatus,
  updateAcademy,
  updateCategory,
} from '@/modules/admin';
import { setToolActive, setToolsVisibility, updateTool } from '@/modules/tools';
import {
  createLibraryCategory,
  createLibraryResource,
  createLibraryTag,
  readResourceForm,
  setLibraryResourceStatus,
  setLibraryVisibility,
  updateLibraryCategory,
  updateLibraryResource,
  updateLibraryTag,
} from '@/modules/library';
import { decideApplication, revokeInstructor } from '@/modules/instructor';
import {
  createBlogPost,
  readBlogForm,
  rollbackBlogPost,
  setBlogPostStatus,
  updateBlogPost,
} from '@/modules/blog';
import { decideCourse } from '@/modules/moderation';
import { revertPage, savePage, setAboutSource } from '@/modules/cms';
import {
  decideWithdrawal,
  failWithdrawalPayout as failPayout,
  recordWithdrawalPayout as recordPayout,
  type WithdrawalFailure,
} from '@/modules/withdrawals';
import {
  decideRefund as decideOrderRefundUseCase,
  failRefund as failOrderRefundUseCase,
  processRefund as processOrderRefundUseCase,
  type RefundFailure,
} from '@/modules/refunds';
import {
  addChapter,
  addLesson,
  createCourse,
  deleteChapter,
  deleteLesson,
  moveChapter,
  renameChapter,
  updateCourse,
  updateLesson,
} from '@/modules/authoring';

/** Console textareas carry one item per line, so the same list validation can serve API and forms. */
function lines(value: FormDataEntryValue | null): string[] {
  return String(value ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function editorHref(courseId: string, params: Record<string, string>): string {
  return `/admin/courses/${courseId}?${new URLSearchParams(params).toString()}`;
}

/**
 * Console mutations (SN-FS-ADM). Server actions keep the auditor in one place: each call goes
 * through a use case that validates, writes and records its audit entry in one transaction.
 */
export async function changeUserStatus(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canWrite(actor, 'users')) redirect('/admin/users?error=forbidden');

  const result = await setUserStatus(actor.id, String(formData.get('userId') ?? ''), {
    status: formData.get('status'),
    reason: formData.get('reason'),
  });

  revalidatePath('/admin/users');
  redirect(
    result.ok
      ? '/admin/users?ok=Status%20updated'
      : `/admin/users?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

export async function changeCourseLifecycle(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  // SN-CMS-001 G5/D13: a moderator reviews courses but does not publish, unpublish or archive one.
  if (!canPublish(actor)) redirect('/admin/courses?error=forbidden');

  const result = await setCourseLifecycle(actor.id, String(formData.get('courseId') ?? ''), {
    action: formData.get('action'),
    reason: formData.get('reason'),
  });

  revalidatePath('/admin/courses');
  revalidatePath('/courses');
  redirect(
    result.ok
      ? '/admin/courses?ok=Course%20updated'
      : `/admin/courses?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

/**
 * SN-FS-CM-F14 / SN-FS-ADM-F30 from the console. The same use case SN-API-104 calls, so the staff
 * guard, the reason rule, the self-decision ban and the audit row cannot drift between the two
 * surfaces.
 */
export async function decideCourseReview(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canModerate(actor)) redirect('/admin/courses?error=forbidden');

  const result = await decideCourse(actor.id, String(formData.get('courseId') ?? ''), {
    decision: formData.get('decision'),
    reason: formData.get('reason'),
  });

  revalidatePath('/admin/courses');
  revalidatePath('/instructor/courses');
  redirect(
    result.ok
      ? `/admin/courses?lifecycle=submitted&ok=${encodeURIComponent('Decision recorded')}`
      : `/admin/courses?lifecycle=submitted&error=${encodeURIComponent(
          result.code === 'validation_failed'
            ? Object.values(result.fields)[0]!
            : result.message,
        )}`,
  );
}

export async function addCategory(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canWrite(actor, 'categories')) redirect('/admin/categories?error=forbidden');

  const result = await createCategory(actor.id, {
    slug: formData.get('slug'),
    name: formData.get('name'),
    description: formData.get('description'),
    academyId: formData.get('academyId'),
  });

  revalidatePath('/admin/categories');
  revalidatePath('/admin/academies');
  redirect(
    result.ok
      ? '/admin/categories?ok=Category%20created'
      : `/admin/categories?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

/** P14-2 (SN-FS-ACA-001 F01–F04): academy taxonomy console actions. */
export async function addAcademy(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canAccess(actor, 'academies')) redirect('/admin/academies?error=forbidden');

  const result = await createAcademy(actor.id, {
    slug: formData.get('slug'),
    name: formData.get('name'),
    tagline: formData.get('tagline'),
    description: formData.get('description'),
  });

  revalidatePath('/admin/academies');
  revalidatePath('/academies');
  revalidatePath('/');
  redirect(
    result.ok
      ? '/admin/academies?ok=Academy%20created'
      : `/admin/academies?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

export async function editAcademy(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canAccess(actor, 'academies')) redirect('/admin/academies?error=forbidden');

  const academyId = String(formData.get('academyId') ?? '');
  const result = await updateAcademy(actor.id, academyId, {
    name: formData.get('name'),
    tagline: formData.get('tagline'),
    description: formData.get('description'),
  });

  revalidatePath('/admin/academies');
  revalidatePath('/academies');
  redirect(
    result.ok
      ? '/admin/academies?ok=Academy%20updated'
      : `/admin/academies?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

export async function toggleAcademy(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canAccess(actor, 'academies')) redirect('/admin/academies?error=forbidden');

  const result = await setAcademyActive(
    actor.id,
    String(formData.get('academyId') ?? ''),
    { isActive: formData.get('isActive') === 'true' },
  );

  revalidatePath('/admin/academies');
  revalidatePath('/academies');
  redirect(
    result.ok
      ? `/admin/academies?ok=${encodeURIComponent(result.value.isActive ? 'Academy activated' : 'Academy deactivated')}`
      : `/admin/academies?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

export async function moveAcademy(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canAccess(actor, 'academies')) redirect('/admin/academies?error=forbidden');

  const academyId = String(formData.get('academyId') ?? '');
  const direction = formData.get('direction') === 'up' ? -1 : 1;
  const academies = await listAcademies(actor.id);
  const index = academies.findIndex((academy) => academy.id === academyId);
  const target = index + direction;

  if (index < 0 || target < 0 || target >= academies.length) {
    redirect('/admin/academies');
  }

  const ids = academies.map((academy) => academy.id);
  [ids[index], ids[target]] = [ids[target]!, ids[index]!];
  const result = await reorderAcademies(actor.id, { ids });

  revalidatePath('/admin/academies');
  revalidatePath('/academies');
  redirect(
    result.ok
      ? '/admin/academies?ok=Order%20updated'
      : `/admin/academies?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

export async function mapCategoryAcademy(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canAccess(actor, 'academies')) redirect('/admin/academies?error=forbidden');

  const result = await assignCategoryAcademy(actor.id, {
    categoryId: formData.get('categoryId'),
    academyId: formData.get('academyId'),
  });

  revalidatePath('/admin/academies');
  revalidatePath('/admin/categories');
  revalidatePath('/academies');
  redirect(
    result.ok
      ? '/admin/academies?ok=Category%20mapped'
      : `/admin/academies?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

export async function setAcademiesFeature(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canSwitchAcademyVisibility(actor)) redirect('/admin/academies?error=forbidden');

  const result = await setAcademyVisibility(actor.id, {
    enabled: formData.get('enabled') === 'true',
  });

  revalidatePath('/admin/academies');
  revalidatePath('/academies');
  revalidatePath('/');
  redirect(
    result.ok
      ? `/admin/academies?ok=${encodeURIComponent(result.value.enabled ? 'Academy hub is now public' : 'Academy hub is now hidden')}`
      : `/admin/academies?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

/** P14-3 (SN-FS-TOOLS-001 F09–F13): Free Tools registry actions. */
export async function editTool(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canWrite(actor, 'tools')) redirect('/admin/tools?error=forbidden');

  const rawPosition = String(formData.get('position') ?? '').trim();
  const result = await updateTool(actor.id, String(formData.get('toolId') ?? ''), {
    description: formData.get('description'),
    relatedCategorySlug: formData.get('relatedCategorySlug'),
    position: rawPosition === '' ? Number.NaN : Number(rawPosition),
  });

  revalidatePath('/admin/tools');
  revalidatePath('/tools');
  redirect(
    result.ok
      ? '/admin/tools?ok=Tool%20updated'
      : `/admin/tools?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

export async function toggleTool(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canWrite(actor, 'tools')) redirect('/admin/tools?error=forbidden');

  const result = await setToolActive(actor.id, String(formData.get('toolId') ?? ''), {
    isActive: formData.get('isActive') === 'true',
  });

  revalidatePath('/admin/tools');
  revalidatePath('/tools');
  redirect(
    result.ok
      ? `/admin/tools?ok=${encodeURIComponent(result.value.isActive ? 'Tool activated' : 'Tool deactivated')}`
      : `/admin/tools?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

export async function setToolsFeature(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canSwitchToolsVisibility(actor)) redirect('/admin/tools?error=forbidden');

  const result = await setToolsVisibility(actor.id, {
    enabled: formData.get('enabled') === 'true',
  });

  revalidatePath('/admin/tools');
  revalidatePath('/tools');
  revalidatePath('/');
  redirect(
    result.ok
      ? `/admin/tools?ok=${encodeURIComponent(result.value.enabled ? 'Free Tools hub is now public' : 'Free Tools hub is now hidden')}`
      : `/admin/tools?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

/** P14-5 (SN-FS-LIB-001 F01–F05, F12, F14, F18): Knowledge Library console actions. */
export async function addLibraryCategory(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canWrite(actor, 'library')) redirect('/admin/library?error=forbidden');

  const result = await createLibraryCategory(actor.id, {
    slug: formData.get('slug'),
    name: formData.get('name'),
    description: formData.get('description'),
  });

  revalidatePath('/admin/library');
  revalidatePath('/library');
  redirect(
    result.ok
      ? '/admin/library?ok=Category%20created'
      : `/admin/library?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

export async function editLibraryCategory(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canWrite(actor, 'library')) redirect('/admin/library?error=forbidden');

  const rawPosition = String(formData.get('position') ?? '').trim();
  const result = await updateLibraryCategory(actor.id, String(formData.get('categoryId') ?? ''), {
    name: formData.get('name'),
    description: formData.get('description'),
    position: rawPosition === '' ? Number.NaN : Number(rawPosition),
    isActive: formData.get('isActive') === 'true',
  });

  revalidatePath('/admin/library');
  revalidatePath('/library');
  redirect(
    result.ok
      ? '/admin/library?ok=Category%20updated'
      : `/admin/library?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

export async function addLibraryTag(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canWrite(actor, 'library')) redirect('/admin/library?error=forbidden');

  const result = await createLibraryTag(actor.id, {
    slug: formData.get('slug'),
    name: formData.get('name'),
  });

  revalidatePath('/admin/library');
  revalidatePath('/library');
  redirect(
    result.ok
      ? '/admin/library?ok=Tag%20created'
      : `/admin/library?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

export async function editLibraryTag(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canWrite(actor, 'library')) redirect('/admin/library?error=forbidden');

  const result = await updateLibraryTag(actor.id, String(formData.get('tagId') ?? ''), {
    name: formData.get('name'),
    isActive: formData.get('isActive') === 'true',
  });

  revalidatePath('/admin/library');
  revalidatePath('/library');
  redirect(
    result.ok
      ? '/admin/library?ok=Tag%20updated'
      : `/admin/library?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

export async function addLibraryResource(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canWrite(actor, 'library')) redirect('/admin/library?error=forbidden');

  const { body, uploads } = await readResourceForm(formData);
  const result = await createLibraryResource(actor.id, body, uploads);

  revalidatePath('/admin/library');
  revalidatePath('/library');
  redirect(
    result.ok
      ? '/admin/library?ok=Resource%20draft%20created'
      : `/admin/library?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

export async function editLibraryResource(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canWrite(actor, 'library')) redirect('/admin/library?error=forbidden');

  const resourceId = String(formData.get('resourceId') ?? '');
  const { body, uploads } = await readResourceForm(formData);
  const result = await updateLibraryResource(actor.id, resourceId, body, uploads);

  revalidatePath('/admin/library');
  revalidatePath('/library');
  redirect(
    result.ok
      ? '/admin/library?ok=Resource%20updated'
      : `/admin/library?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

export async function setLibraryStatus(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canWrite(actor, 'library')) redirect('/admin/library?error=forbidden');

  const action = String(formData.get('action') ?? '');
  const result = await setLibraryResourceStatus(actor.id, String(formData.get('resourceId') ?? ''), {
    action,
    reason: formData.get('reason'),
    confirmRights: formData.get('confirmRights') === 'true' || formData.get('confirmRights') === 'on',
  });

  revalidatePath('/admin/library');
  revalidatePath('/library');
  revalidatePath('/sitemap.xml');
  const done =
    action === 'publish'
      ? 'Resource%20published'
      : action === 'archive'
        ? 'Resource%20archived'
        : action === 'restore'
          ? 'Resource%20restored%20to%20draft'
          : 'Resource%20taken%20down';
  redirect(
    result.ok
      ? `/admin/library?ok=${done}`
      : `/admin/library?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

export async function setLibraryFeature(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canSwitchLibraryVisibility(actor)) redirect('/admin/library?error=forbidden');

  const result = await setLibraryVisibility(actor.id, {
    enabled: formData.get('enabled') === 'true',
  });

  revalidatePath('/admin/library');
  revalidatePath('/library');
  revalidatePath('/');
  revalidatePath('/sitemap.xml');
  redirect(
    result.ok
      ? `/admin/library?ok=${encodeURIComponent(result.value.enabled ? 'Library hub is now public' : 'Library hub is now hidden')}`
      : `/admin/library?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

export async function addCourse(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canAuthor(actor)) redirect('/admin/courses?error=forbidden');

  const result = await createCourse(actor.id, {
    title: formData.get('title'),
    categoryId: formData.get('categoryId'),
    level: formData.get('level'),
    language: formData.get('language'),
    quizEnabled: formData.get('quizEnabled') === 'on',
    certificateEnabled: formData.get('certificateEnabled') === 'on',
    certificateRequiresQuiz: formData.get('certificateRequiresQuiz') === 'on',
  });

  if (!result.ok) redirect(`/admin/courses/new?error=${encodeURIComponent(result.message)}`);

  revalidatePath('/admin/courses');
  redirect(editorHref(result.value.id, { ok: 'Course created' }));
}

/** SN-FS-CM-F02: subtitle, description, outcomes, requirements, thumbnail and promo media. */
export async function saveCourseMetadata(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  const courseId = String(formData.get('courseId') ?? '');
  if (!canAuthor(actor)) redirect('/admin/courses?error=forbidden');

  const result = await updateCourse(actor.id, courseId, {
    title: formData.get('title'),
    subtitle: formData.get('subtitle'),
    description: formData.get('description'),
    outcomes: lines(formData.get('outcomes')),
    requirements: lines(formData.get('requirements')),
    categoryId: formData.get('categoryId'),
    level: formData.get('level'),
    language: formData.get('language'),
    thumbnailUrl: formData.get('thumbnailUrl'),
    promoMediaUrl: formData.get('promoMediaUrl'),
    quizEnabled: formData.get('quizEnabled') === 'on',
    certificateEnabled: formData.get('certificateEnabled') === 'on',
    certificateRequiresQuiz: formData.get('certificateRequiresQuiz') === 'on',
  });

  revalidatePath('/admin/courses');
  revalidatePath(`/admin/courses/${courseId}`);
  redirect(
    result.ok
      ? editorHref(courseId, { ok: 'Course saved' })
      : editorHref(courseId, { error: result.message }),
  );
}

export async function addCourseChapter(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  const courseId = String(formData.get('courseId') ?? '');
  if (!canAuthor(actor)) redirect('/admin/courses?error=forbidden');

  const result = await addChapter(actor.id, courseId, { title: formData.get('title') });

  revalidatePath(`/admin/courses/${courseId}`);
  redirect(
    result.ok
      ? editorHref(courseId, { ok: 'Chapter added' })
      : editorHref(courseId, { error: result.message }),
  );
}

export async function renameCourseChapter(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  const courseId = String(formData.get('courseId') ?? '');
  if (!canAuthor(actor)) redirect('/admin/courses?error=forbidden');

  const result = await renameChapter(
    actor.id,
    courseId,
    String(formData.get('chapterId') ?? ''),
    { title: formData.get('title') },
  );

  revalidatePath(`/admin/courses/${courseId}`);
  redirect(
    result.ok
      ? editorHref(courseId, { ok: 'Chapter renamed' })
      : editorHref(courseId, { error: result.message }),
  );
}

export async function moveCourseChapter(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  const courseId = String(formData.get('courseId') ?? '');
  if (!canAuthor(actor)) redirect('/admin/courses?error=forbidden');

  const result = await moveChapter(
    actor.id,
    courseId,
    String(formData.get('chapterId') ?? ''),
    { direction: formData.get('direction') },
  );

  revalidatePath(`/admin/courses/${courseId}`);
  redirect(
    result.ok
      ? editorHref(courseId, { ok: 'Chapter moved' })
      : editorHref(courseId, { error: result.message }),
  );
}

/** SN-FS-CM-F03: structural deletion is bound to drafts, and UIS s8 requires typed confirmation. */
export async function removeCourseChapter(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  const courseId = String(formData.get('courseId') ?? '');
  if (!canAuthor(actor)) redirect('/admin/courses?error=forbidden');

  if (String(formData.get('confirm') ?? '').trim().toLowerCase() !== 'delete') {
    redirect(editorHref(courseId, { error: 'Type delete to confirm.' }));
  }

  const result = await deleteChapter(actor.id, courseId, String(formData.get('chapterId') ?? ''));

  revalidatePath(`/admin/courses/${courseId}`);
  redirect(
    result.ok
      ? editorHref(courseId, { ok: 'Chapter deleted' })
      : editorHref(courseId, { error: result.message }),
  );
}

/** SN-FS-CM-F04: lesson fields depend on the type; the use case validates the chosen set. */
export async function addCourseLesson(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  const courseId = String(formData.get('courseId') ?? '');
  if (!canAuthor(actor)) redirect('/admin/courses?error=forbidden');

  const result = await addLesson(
    actor.id,
    courseId,
    String(formData.get('chapterId') ?? ''),
    {
      title: formData.get('title'),
      type: formData.get('type'),
      body: formData.get('body'),
      mediaUrl: formData.get('mediaUrl'),
      durationSeconds: formData.get('durationSeconds'),
      imageUrl: formData.get('imageUrl'),
      resourceUrl: formData.get('resourceUrl'),
      resourceName: formData.get('resourceName'),
      audioUrl: formData.get('audioUrl'),
    },
  );

  revalidatePath(`/admin/courses/${courseId}`);
  redirect(
    result.ok
      ? editorHref(courseId, { ok: 'Lesson added' })
      : editorHref(courseId, { error: result.message }),
  );
}

export async function saveCourseLesson(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  const courseId = String(formData.get('courseId') ?? '');
  if (!canAuthor(actor)) redirect('/admin/courses?error=forbidden');

  const result = await updateLesson(
    actor.id,
    courseId,
    String(formData.get('lessonId') ?? ''),
    {
      title: formData.get('title'),
      type: formData.get('type'),
      body: formData.get('body'),
      mediaUrl: formData.get('mediaUrl'),
      durationSeconds: formData.get('durationSeconds'),
      imageUrl: formData.get('imageUrl'),
      resourceUrl: formData.get('resourceUrl'),
      resourceName: formData.get('resourceName'),
      audioUrl: formData.get('audioUrl'),
    },
  );

  revalidatePath(`/admin/courses/${courseId}`);
  redirect(
    result.ok
      ? editorHref(courseId, { ok: 'Lesson saved' })
      : editorHref(courseId, { error: result.message }),
  );
}

export async function removeCourseLesson(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  const courseId = String(formData.get('courseId') ?? '');
  if (!canAuthor(actor)) redirect('/admin/courses?error=forbidden');

  if (String(formData.get('confirm') ?? '').trim().toLowerCase() !== 'delete') {
    redirect(editorHref(courseId, { error: 'Type delete to confirm.' }));
  }

  const result = await deleteLesson(actor.id, courseId, String(formData.get('lessonId') ?? ''));

  revalidatePath(`/admin/courses/${courseId}`);
  redirect(
    result.ok
      ? editorHref(courseId, { ok: 'Lesson deleted' })
      : editorHref(courseId, { error: result.message }),
  );
}

export async function toggleCategory(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canWrite(actor, 'categories')) redirect('/admin/categories?error=forbidden');

  const result = await updateCategory(actor.id, String(formData.get('categoryId') ?? ''), {
    isActive: formData.get('isActive') === 'true',
  });

  revalidatePath('/admin/categories');
  redirect(
    result.ok
      ? '/admin/categories?ok=Category%20updated'
      : `/admin/categories?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

/**
 * SN-FS-IM-F05 from the console. The same use case the API route calls, so the capability, the
 * reason rules, the self-decision ban and the audit row cannot drift between the two surfaces.
 */
export async function decideInstructorApplication(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canDecide(actor)) redirect('/admin/instructors?error=forbidden');

  const result = await decideApplication(actor.id, String(formData.get('applicationId') ?? ''), {
    decision: formData.get('decision'),
    reason: formData.get('reason'),
  });

  revalidatePath('/admin/instructors');
  redirect(
    result.ok
      ? '/admin/instructors?ok=Decision%20recorded'
      : `/admin/instructors?error=${encodeURIComponent(result.code === 'validation_failed' ? Object.values(result.fields)[0]! : result.message)}`,
  );
}

/** SN-FS-IM-F12 from the console; the courses leave the catalogue and learners keep their access. */
export async function revokeInstructorProfile(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canRevokeInstructor(actor)) redirect('/admin/instructors?error=forbidden');

  const result = await revokeInstructor(actor.id, String(formData.get('accountId') ?? ''), {
    reason: formData.get('reason'),
  });

  revalidatePath('/admin/instructors');
  revalidatePath('/courses');
  redirect(
    result.ok
      ? `/admin/instructors?ok=${encodeURIComponent(`${result.coursesUnlisted} course(s) unlisted`)}`
      : `/admin/instructors?error=${encodeURIComponent(result.code === 'validation_failed' ? Object.values(result.fields)[0]! : result.message)}`,
  );
}

/**
 * Static page editing (SN-SPC-001 §5.7, SN-FR-150). The form carries the fields the renderer draws —
 * a section per slot with its paragraphs and bullets one per line, an FAQ group per slot with its
 * questions and answers — and the use case hands the body to `content.save_page`, so the console and
 * SN-API-116 cannot disagree about a limit.
 */
const MAX_SECTION_SLOTS = 20;
const MAX_FAQ_GROUP_SLOTS = 10;
const MAX_FAQ_ITEM_SLOTS = 20;

function fieldText(formData: FormData, name: string): string {
  return String(formData.get(name) ?? '').trim();
}

function readSections(formData: FormData): unknown[] {
  const sections: unknown[] = [];
  for (let slot = 0; slot < MAX_SECTION_SLOTS; slot += 1) {
    const heading = fieldText(formData, `section-${slot}-heading`);
    const paragraphs = lines(formData.get(`section-${slot}-paragraphs`));
    const bullets = lines(formData.get(`section-${slot}-bullets`));
    if (heading === '' && paragraphs.length === 0 && bullets.length === 0) continue;
    sections.push({
      ...(heading === '' ? {} : { heading }),
      ...(paragraphs.length === 0 ? {} : { paragraphs }),
      ...(bullets.length === 0 ? {} : { bullets }),
    });
  }
  return sections;
}

function readFaqs(formData: FormData): unknown[] {
  const groups: unknown[] = [];
  for (let group = 0; group < MAX_FAQ_GROUP_SLOTS; group += 1) {
    const name = fieldText(formData, `faq-${group}-group`);
    const items: unknown[] = [];
    for (let item = 0; item < MAX_FAQ_ITEM_SLOTS; item += 1) {
      const question = fieldText(formData, `faq-${group}-${item}-question`);
      const answer = fieldText(formData, `faq-${group}-${item}-answer`);
      if (question === '' && answer === '') continue;
      items.push({ question, answer });
    }
    if (name === '' && items.length === 0) continue;
    groups.push({ group: name, items });
  }
  return groups;
}

/** Save draft, or save and publish in one transition (§5.3). Either way a new version is appended. */
export async function saveStaticPage(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  const slug = String(formData.get('slug') ?? '');
  if (!canWrite(actor, 'pages')) redirect('/admin/pages?error=forbidden');

  const publish = formData.get('intent') === 'publish';
  const result = await savePage(actor.id, slug, {
    title: formData.get('title'),
    description: formData.get('description'),
    intro: formData.get('intro'),
    sections: readSections(formData),
    faqs: readFaqs(formData),
    publish,
  });

  revalidatePath('/admin/pages');
  revalidatePath(`/admin/pages/${slug}`);
  revalidatePath(`/${slug}`);

  redirect(
    result.ok
      ? `/admin/pages/${slug}?ok=${encodeURIComponent(publish ? 'Published' : 'Draft saved')}`
      : `/admin/pages/${slug}?error=${encodeURIComponent(result.message)}`,
  );
}

/** P14-6 (SN-FS-CH-001 F02–F06, F11/F12): admin blog console actions. */
export async function addBlogPost(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canWrite(actor, 'blog')) redirect('/admin?error=forbidden');

  const { body, uploads } = await readBlogForm(formData);
  const result = await createBlogPost(actor.id, body, uploads);

  revalidatePath('/admin/content/blog');
  revalidatePath('/blog');
  if (!result.ok) {
    redirect(`/admin/content/blog?error=${encodeURIComponent(result.message ?? result.code)}`);
  }
  redirect(`/admin/content/blog/${result.value.id}?ok=Draft%20created`);
}

export async function saveBlogPost(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  const postId = String(formData.get('postId') ?? '');
  if (!canWrite(actor, 'blog')) redirect(`/admin/content/blog/${postId}?error=forbidden`);

  const { body, uploads } = await readBlogForm(formData);
  const result = await updateBlogPost(actor.id, postId, body, uploads);

  revalidatePath('/admin/content/blog');
  revalidatePath(`/admin/content/blog/${postId}`);
  revalidatePath('/blog');
  revalidatePath('/search');
  redirect(
    result.ok
      ? `/admin/content/blog/${postId}?ok=Post%20saved`
      : `/admin/content/blog/${postId}?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

export async function changeBlogPostStatus(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  const postId = String(formData.get('postId') ?? '');
  if (!canWrite(actor, 'blog')) redirect('/admin?error=forbidden');

  const action = String(formData.get('action') ?? '');
  const result = await setBlogPostStatus(actor.id, postId, {
    action,
    publishAt: formData.get('publishAt'),
  });

  revalidatePath('/admin/content/blog');
  revalidatePath(`/admin/content/blog/${postId}`);
  revalidatePath('/blog');
  revalidatePath('/');
  revalidatePath('/search');
  revalidatePath('/sitemap.xml');

  const back = String(formData.get('returnTo') ?? '') === 'editor'
    ? `/admin/content/blog/${postId}`
    : '/admin/content/blog';
  const done =
    action === 'publish'
      ? 'Post%20published'
      : action === 'schedule'
        ? 'Post%20scheduled'
        : action === 'unpublish'
          ? 'Post%20unpublished'
          : action === 'archive'
            ? 'Post%20archived'
            : action === 'restore'
              ? 'Post%20restored%20to%20draft'
              : 'Draft%20deleted';
  redirect(
    result.ok
      ? `${back}?ok=${done}`
      : `${back}?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

export async function revertBlogPost(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  const postId = String(formData.get('postId') ?? '');
  if (!canWrite(actor, 'blog')) redirect(`/admin/content/blog/${postId}?error=forbidden`);

  const result = await rollbackBlogPost(actor.id, postId, { version: formData.get('version') });

  revalidatePath('/admin/content/blog');
  revalidatePath(`/admin/content/blog/${postId}`);
  revalidatePath('/blog');
  redirect(
    result.ok
      ? `/admin/content/blog/${postId}?ok=Version%20restored%20as%20a%20new%20version`
      : `/admin/content/blog/${postId}?error=${encodeURIComponent(result.message ?? result.code)}`,
  );
}

/**
 * Which About page the public sees (P8-13 follow-up). The setting is one row in `admin.settings`, so
 * the switch needs no second page row and no deployment; the Administrator guard mirrors the table's
 * own write policy.
 */
export async function setAboutPageSource(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canSwitchAboutSource(actor)) redirect('/admin/pages?error=forbidden');

  const result = await setAboutSource(actor.id, formData.get('source') === 'written');

  revalidatePath('/admin/pages');
  revalidatePath('/about');

  redirect(
    result.ok
      ? `/admin/pages?ok=${encodeURIComponent(result.written ? 'About page shows the written page' : 'About page shows the design')}`
      : `/admin/pages?error=${encodeURIComponent(result.message)}`,
  );
}

/** Recovering a version publishes it as a new one, which is why the panel confirms first (§5.7, D4). */
export async function recoverPageVersion(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  const slug = String(formData.get('slug') ?? '');
  if (!canWrite(actor, 'pages')) redirect('/admin/pages?error=forbidden');

  const result = await revertPage(actor.id, slug, { version: formData.get('version') });

  revalidatePath('/admin/pages');
  revalidatePath(`/admin/pages/${slug}`);
  revalidatePath(`/${slug}`);

  redirect(
    result.ok
      ? `/admin/pages/${slug}?ok=Version%20recovered`
      : `/admin/pages/${slug}?error=${encodeURIComponent(result.message)}`,
  );
}

/**
 * P11-5's three console writes (SN-UIS-001 §8, SN-API-108 and the payout recordings beside it).
 * Each calls the same use case the API calls, so the reason rules, the decision-once rule and the
 * reservation's arithmetic cannot drift between the console and the routes.
 */
function withdrawalError(failure: WithdrawalFailure): string {
  if (failure.fields) {
    const [first] = Object.values(failure.fields);
    if (first) return first;
  }
  return failure.message;
}

export async function decideWithdrawalRequest(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canFinanceWithdrawals(actor)) redirect('/admin/withdrawals?error=forbidden');

  const approve = formData.get('approve') === 'true';
  const outcome = await decideWithdrawal(actor.id, String(formData.get('withdrawalId') ?? ''), {
    approve,
    reason: formData.get('reason'),
  });

  revalidatePath('/admin/withdrawals');
  revalidatePath('/instructor/withdrawals');

  redirect(
    outcome.ok
      ? `/admin/withdrawals?ok=${encodeURIComponent(approve ? 'Withdrawal approved' : 'Withdrawal rejected')}`
      : `/admin/withdrawals?error=${encodeURIComponent(withdrawalError(outcome))}`,
  );
}

export async function recordWithdrawalPayout(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canFinanceWithdrawals(actor)) redirect('/admin/withdrawals?error=forbidden');

  const outcome = await recordPayout(actor.id, String(formData.get('withdrawalId') ?? ''), {
    reference: formData.get('reference'),
    method: formData.get('method'),
  });

  revalidatePath('/admin/withdrawals');
  revalidatePath('/instructor/withdrawals');
  revalidatePath('/instructor/earnings');

  redirect(
    outcome.ok
      ? '/admin/withdrawals?ok=Payout%20recorded'
      : `/admin/withdrawals?error=${encodeURIComponent(withdrawalError(outcome))}`,
  );
}

export async function failWithdrawalPayout(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  if (!canFinanceWithdrawals(actor)) redirect('/admin/withdrawals?error=forbidden');

  const outcome = await failPayout(actor.id, String(formData.get('withdrawalId') ?? ''), {
    reason: formData.get('reason'),
  });

  revalidatePath('/admin/withdrawals');
  revalidatePath('/instructor/withdrawals');

  redirect(
    outcome.ok
      ? '/admin/withdrawals?ok=Failure%20recorded'
      : `/admin/withdrawals?error=${encodeURIComponent(withdrawalError(outcome))}`,
  );
}

/**
 * P11-6's three console writes (SN-REF-001 §4.6, D12): the same use cases the API calls, so the
 * reason rules, the self-decision refusal and the approval gate cannot drift between the console
 * and the routes. The refund's own page is the order's, which is where the UI specification puts
 * the refund action, so each redirect returns there with the outcome.
 */
function refundError(failure: RefundFailure): string {
  if (failure.fields) {
    const [first] = Object.values(failure.fields);
    if (first) return first;
  }
  return failure.message;
}

function orderHref(reference: string, params: Record<string, string>): string {
  const base = reference === '' ? '/admin/orders' : `/admin/orders/${encodeURIComponent(reference)}`;
  return `${base}?${new URLSearchParams(params).toString()}`;
}

export async function decideRefundRequest(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  const reference = String(formData.get('reference') ?? '').trim();
  if (!canFinanceRefunds(actor)) redirect(orderHref(reference, { error: 'forbidden' }));

  const approve = formData.get('approve') === 'true';
  const outcome = await decideOrderRefundUseCase(actor.id, String(formData.get('refundId') ?? ''), {
    approve,
    reason: formData.get('reason'),
  });

  revalidatePath('/admin/orders');
  if (reference !== '') {
    revalidatePath(`/admin/orders/${reference}`);
    revalidatePath(`/dashboard/purchases/${reference}`);
  }

  redirect(
    outcome.ok
      ? orderHref(reference, { ok: approve ? 'Refund approved' : 'Refund rejected' })
      : orderHref(reference, { error: refundError(outcome) }),
  );
}

export async function processRefundRequest(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  const reference = String(formData.get('reference') ?? '').trim();
  if (!canFinanceRefunds(actor)) redirect(orderHref(reference, { error: 'forbidden' }));

  const outcome = await processOrderRefundUseCase(actor.id, String(formData.get('refundId') ?? ''), {
    providerReference: formData.get('providerReference'),
  });

  revalidatePath('/admin/orders');
  if (reference !== '') {
    revalidatePath(`/admin/orders/${reference}`);
    revalidatePath(`/dashboard/purchases/${reference}`);
    revalidatePath('/instructor/earnings');
  }

  redirect(
    outcome.ok
      ? orderHref(reference, { ok: 'Refund processed' })
      : orderHref(reference, { error: refundError(outcome) }),
  );
}

export async function failRefundRequest(formData: FormData): Promise<void> {
  const actor = await getPageActor();
  const reference = String(formData.get('reference') ?? '').trim();
  if (!canFinanceRefunds(actor)) redirect(orderHref(reference, { error: 'forbidden' }));

  const outcome = await failOrderRefundUseCase(actor.id, String(formData.get('refundId') ?? ''), {
    reason: formData.get('reason'),
  });

  revalidatePath('/admin/orders');
  if (reference !== '') revalidatePath(`/admin/orders/${reference}`);

  redirect(
    outcome.ok
      ? orderHref(reference, { ok: 'Failed attempt recorded' })
      : orderHref(reference, { error: refundError(outcome) }),
  );
}
