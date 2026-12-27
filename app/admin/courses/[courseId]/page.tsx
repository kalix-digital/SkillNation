import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import {
  addCourseChapter,
  addCourseLesson,
  moveCourseChapter,
  removeCourseChapter,
  removeCourseLesson,
  renameCourseChapter,
  saveCourseLesson,
  saveCourseMetadata,
} from '../../actions';
import { AdminPageHeader, badgeFor } from '@/components/admin/admin-ui';
import { LessonFields } from '@/components/admin/lesson-fields';
import { canAuthor } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { listCategories } from '@/modules/admin';
import { getAuthoringCourse } from '@/modules/authoring';
import { isUuid } from '@/modules/learning';

export const metadata = { title: 'Edit course · Admin' };

/** Platform course editor (SN-FS-CM-F02…F05, SN-FS-ADM-F34). */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const FIELD = 'mt-1 w-full rounded-xl border border-white/10 bg-surface-base/60 px-3 py-2 text-sm';
const LABEL = 'text-xs font-medium text-ink-secondary';

/** Mirrors the repository guards so the console can explain a frozen form instead of failing. */
const METADATA_STATES = ['draft', 'unpublished', 'published'];
const CURRICULUM_STATES = ['draft', 'unpublished'];

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function CourseEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string }>;
  searchParams: SearchParams;
}) {
  const { courseId } = await params;
  const query = await searchParams;
  const ok = first(query.ok);
  const error = first(query.error);

  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=/admin/courses/${courseId}`);
  if (!canAuthor(actor)) redirect('/admin/courses?error=forbidden');

  const course = isUuid(courseId) ? await getAuthoringCourse(actor.id, courseId) : null;
  if (!course) notFound();

  const categories = await listCategories(actor.id);

  const canEditMetadata = METADATA_STATES.includes(course.lifecycle);
  const canEditCurriculum = CURRICULUM_STATES.includes(course.lifecycle);
  const canDelete = course.lifecycle === 'draft';
  const lessonCount = course.chapters.reduce((total, chapter) => total + chapter.lessons.length, 0);

  return (
    <>
      <Link href="/admin/courses" className="text-sm text-ink-secondary hover:text-ink-primary">
        ← Courses
      </Link>

      <div className="mt-4">
        <AdminPageHeader
          eyebrow="Course editor"
          title={course.title}
          description={`${course.categoryName} · ${course.level} · ${course.language} · ${course.chapters.length} chapters · ${lessonCount} lessons`}
          actions={
            <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold capitalize ${badgeFor(course.lifecycle)}`}>
              {course.lifecycle}
            </span>
          }
        />
      </div>

      {ok && (
        <p role="status" className="mt-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          {ok}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      )}

      <section className="mt-6">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
          <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
          Details
        </h2>
        <p className="mt-1 text-sm text-ink-secondary">
          Course metadata can be corrected after publication; the curriculum below cannot.
        </p>

        <form
          action={saveCourseMetadata}
          className="mt-4 rounded-2xl border border-white/10 bg-surface-raised/80 p-5"
        >
          <input type="hidden" name="courseId" value={course.id} />
          <fieldset disabled={!canEditMetadata} className="grid gap-4 sm:grid-cols-2">
            <label className="sm:col-span-2">
              <span className={LABEL}>Title</span>
              <input name="title" required minLength={5} maxLength={120} defaultValue={course.title} className={FIELD} />
            </label>

            <label className="sm:col-span-2">
              <span className={LABEL}>Subtitle</span>
              <input name="subtitle" maxLength={160} defaultValue={course.subtitle ?? ''} className={FIELD} />
            </label>

            <label className="sm:col-span-2">
              <span className={LABEL}>Description</span>
              <textarea name="description" rows={4} maxLength={5000} defaultValue={course.description ?? ''} className={FIELD} />
            </label>

            <label>
              <span className={LABEL}>Category</span>
              <select name="categoryId" defaultValue={course.categoryId} className={FIELD}>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span className={LABEL}>Level</span>
              <select name="level" defaultValue={course.level} className={FIELD}>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </label>

            <label>
              <span className={LABEL}>Language</span>
              <input name="language" defaultValue={course.language} required pattern="[a-z]{2}(-[A-Z]{2})?" className={FIELD} />
            </label>

            <label>
              <span className={LABEL}>Thumbnail link</span>
              <input name="thumbnailUrl" defaultValue={course.thumbnailUrl ?? ''} placeholder="https://…" className={FIELD} />
            </label>

            <label>
              <span className={LABEL}>Promo media link</span>
              <input name="promoMediaUrl" defaultValue={course.promoMediaUrl ?? ''} placeholder="https://…" className={FIELD} />
            </label>

            <label>
              <span className={LABEL}>Outcomes (one per line)</span>
              <textarea name="outcomes" rows={4} defaultValue={course.outcomes.join('\n')} className={FIELD} />
            </label>

            <label>
              <span className={LABEL}>Requirements (one per line)</span>
              <textarea name="requirements" rows={4} defaultValue={course.requirements.join('\n')} className={FIELD} />
            </label>

            <fieldset className="grid gap-2 rounded-xl border border-white/10 bg-surface-base/40 p-3 sm:col-span-2">
              <legend className="px-1 text-xs font-medium text-ink-secondary">
                Assessment and certificate (optional)
              </legend>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="quizEnabled"
                  defaultChecked={course.quizEnabled}
                  className="h-4 w-4 accent-violet-accent"
                />
                Add a final quiz to this course
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="certificateEnabled"
                  defaultChecked={course.certificateEnabled}
                  className="h-4 w-4 accent-violet-accent"
                />
                Issue a certificate when the course is completed
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="certificateRequiresQuiz"
                  defaultChecked={course.certificateRequiresQuiz}
                  className="h-4 w-4 accent-violet-accent"
                />
                The certificate needs a passed quiz
              </label>
            </fieldset>
          </fieldset>

          {canEditMetadata && (
            <button type="submit" className="btn-primary mt-4">
              Save details
            </button>
          )}
        </form>
      </section>

      <section className="mt-10">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
          <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
          Curriculum
        </h2>
        <p className="mt-1 text-sm text-ink-secondary">
          {canEditCurriculum
            ? 'Add chapters in teaching order, then lessons inside them. Deleting a chapter also deletes its lessons.'
            : `A ${course.lifecycle} course keeps its curriculum: unpublish it to add, rename or remove chapters and lessons.`}
        </p>

        {course.chapters.map((chapter) => (
          <article key={chapter.id} className="mt-5 rounded-2xl border border-white/10 bg-surface-raised/80 p-5">
            <div className="flex flex-wrap items-end gap-3">
              <form action={renameCourseChapter} className="flex flex-1 flex-wrap items-end gap-2">
                <input type="hidden" name="courseId" value={course.id} />
                <input type="hidden" name="chapterId" value={chapter.id} />
                <label className="min-w-56 flex-1">
                  <span className={LABEL}>Chapter {chapter.position}</span>
                  <input
                    name="title"
                    required
                    minLength={2}
                    maxLength={120}
                    defaultValue={chapter.title}
                    disabled={!canEditCurriculum}
                    className={FIELD}
                  />
                </label>
                {canEditCurriculum && (
                  <button type="submit" className="btn-ghost !py-2">
                    Rename
                  </button>
                )}
              </form>

              {canEditCurriculum && (
                <div className="flex gap-2">
                  <form action={moveCourseChapter}>
                    <input type="hidden" name="courseId" value={course.id} />
                    <input type="hidden" name="chapterId" value={chapter.id} />
                    <input type="hidden" name="direction" value="up" />
                    <button type="submit" className="btn-ghost !px-3 !py-2 text-xs" aria-label={`Move ${chapter.title} up`}>
                      ↑
                    </button>
                  </form>
                  <form action={moveCourseChapter}>
                    <input type="hidden" name="courseId" value={course.id} />
                    <input type="hidden" name="chapterId" value={chapter.id} />
                    <input type="hidden" name="direction" value="down" />
                    <button
                      type="submit"
                      className="btn-ghost !px-3 !py-2 text-xs"
                      aria-label={`Move ${chapter.title} down`}
                    >
                      ↓
                    </button>
                  </form>
                </div>
              )}
            </div>

            <div className="mt-4">
              {chapter.lessons.length === 0 && (
                <p className="text-sm text-ink-muted">No lessons in this chapter yet.</p>
              )}

              {chapter.lessons.map((lesson) => (
                <details key={lesson.id} className="mt-2 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2">
                  <summary className="cursor-pointer text-sm">
                    <span className="text-ink-muted">{lesson.position}.</span> {lesson.title}
                    <span className="ml-2 text-xs capitalize text-ink-muted">{lesson.type}</span>
                  </summary>

                  <form action={saveCourseLesson} className="mt-3">
                    <input type="hidden" name="courseId" value={course.id} />
                    <input type="hidden" name="lessonId" value={lesson.id} />
                    <fieldset disabled={!canEditCurriculum}>
                      <LessonFields
                        lockedType
                        defaults={{
                          title: lesson.title,
                          type: lesson.type,
                          body: lesson.body,
                          mediaUrl: lesson.mediaAssetId,
                          durationSeconds: lesson.durationSeconds,
                          imageUrl: lesson.imageUrl,
                          resourceUrl: lesson.resourceUrl,
                          resourceName: lesson.resourceName,
                          audioUrl: lesson.mediaAssetId,
                          audioAssetId: lesson.audioAssetId,
                        }}
                      />
                      {canEditCurriculum && (
                        <button type="submit" className="btn-primary mt-3 !py-2 text-sm">
                          Save lesson
                        </button>
                      )}
                    </fieldset>
                  </form>

                  {canDelete && (
                    <details className="mt-3">
                      <summary className="cursor-pointer text-xs text-ink-muted">Delete lesson</summary>
                      <form action={removeCourseLesson} className="mt-2 flex flex-wrap items-end gap-2">
                        <input type="hidden" name="courseId" value={course.id} />
                        <input type="hidden" name="lessonId" value={lesson.id} />
                        <label>
                          <span className={LABEL}>Type delete to confirm</span>
                          <input
                            name="confirm"
                            required
                            placeholder="delete"
                            aria-label={`Type delete to remove ${lesson.title}`}
                            className={`${FIELD} w-40`}
                          />
                        </label>
                        <button type="submit" className="btn-ghost !py-2 text-xs">
                          Delete lesson
                        </button>
                      </form>
                    </details>
                  )}
                </details>
              ))}
            </div>

            {canEditCurriculum && (
              <details className="mt-4">
                <summary className="cursor-pointer text-sm text-ink-secondary">Add lesson</summary>
                <form action={addCourseLesson} className="mt-3">
                  <input type="hidden" name="courseId" value={course.id} />
                  <input type="hidden" name="chapterId" value={chapter.id} />
                  <LessonFields />
                  <button type="submit" className="btn-primary mt-3 !py-2 text-sm">
                    Add lesson
                  </button>
                </form>
              </details>
            )}

            {canDelete && (
              <details className="mt-3">
                <summary className="cursor-pointer text-xs text-ink-muted">Delete chapter</summary>
                <form action={removeCourseChapter} className="mt-2 flex flex-wrap items-end gap-2">
                  <input type="hidden" name="courseId" value={course.id} />
                  <input type="hidden" name="chapterId" value={chapter.id} />
                  <label>
                    <span className={LABEL}>Type delete to confirm</span>
                    <input
                      name="confirm"
                      required
                      placeholder="delete"
                      aria-label={`Type delete to remove ${chapter.title}`}
                      className={`${FIELD} w-40`}
                    />
                  </label>
                  <button type="submit" className="btn-ghost !py-2 text-xs">
                    Delete chapter and its lessons
                  </button>
                </form>
              </details>
            )}
          </article>
        ))}

        {canEditCurriculum && (
          <form action={addCourseChapter} className="mt-6 flex flex-wrap items-end gap-2">
            <input type="hidden" name="courseId" value={course.id} />
            <label className="min-w-56 flex-1">
              <span className={LABEL}>New chapter title</span>
              <input name="title" required minLength={2} maxLength={120} className={FIELD} />
            </label>
            <button type="submit" className="btn-primary !py-2">
              Add chapter
            </button>
          </form>
        )}
      </section>
    </>
  );
}
