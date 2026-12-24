import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { LessonFields } from '@/components/admin/lesson-fields';
import { CourseMetadataForm } from '@/components/instructor/course-metadata-form';
import { LessonEditor } from '@/components/instructor/lesson-editor';
import { getPageActor } from '@/lib/auth/page-actor';
import { canAuthorCourses } from '@/lib/instructor/guard';
import { formatInstant } from '@/lib/time/format';
import { pageTimeZone } from '@/lib/time/server';
import { listCategories } from '@/modules/admin';
import { courseReadiness, getAuthoringCourse } from '@/modules/authoring';
import { isUuid } from '@/modules/learning';
import { getCourseReview, getModerationHistory } from '@/modules/moderation';
import {
  addOwnedChapter,
  addOwnedLesson,
  moveOwnedChapter,
  removeOwnedChapter,
  removeOwnedLesson,
  renameOwnedChapter,
  submitOwnedCourse,
} from '../actions';

export const metadata = { title: 'Edit course' };

/**
 * The instructor course editor (SN-FS-CM-F01–F04, F11, F12).
 *
 * Metadata and lesson content autosave; chapters and structural changes post to server actions. The
 * lifecycle mirrors the console's: metadata stays editable while a course is draft, unpublished or
 * published, the curriculum freezes at publication (SN-FS-CM §6), and only a draft may lose a chapter
 * or lesson (F03). A clear checklist enables the submit button (F13); while the course is with the
 * reviewers the page shows the submitted date, and a decision returns the reviewer's note here
 * (SN-CMS-001 §5.6).
 */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const FIELD = 'mt-1 w-full rounded border border-line-strong bg-surface-raised px-3 py-2 text-sm';
const LABEL = 'text-xs font-medium text-ink-secondary';

const METADATA_STATES = ['draft', 'unpublished', 'published', 'submitted'];
// F18/D12: a published course accepts structural edits, but saving one sends it back for review.
const CURRICULUM_STATES = ['draft', 'unpublished', 'published', 'submitted'];
const DELETION_STATES = ['draft', 'published', 'submitted'];

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function shortDate(iso: string | null, timeZone: string | null): string {
  if (!iso) return '—';
  return formatInstant(iso, { day: 'numeric', month: 'short', year: 'numeric' }, 'en-GB', timeZone);
}

export default async function InstructorCourseEditorPage({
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
  if (!actor) redirect(`/login?next=/instructor/courses/${courseId}`);
  if (!canAuthorCourses(actor)) redirect('/instructor');
  const timeZone = await pageTimeZone();

  const course = isUuid(courseId) ? await getAuthoringCourse(actor.id, courseId) : null;
  if (!course) notFound();

  const categories = await listCategories(actor.id);
  const readiness = courseReadiness(course);
  const review = await getCourseReview(actor.id, course.id);
  const history = await getModerationHistory(actor.id, course.id);
  const returned = course.moderation === 'changes_requested' || course.moderation === 'rejected';
  const reReviewOnSave = course.lifecycle === 'published' && course.moderation === 'approved';

  const canEditMetadata = METADATA_STATES.includes(course.lifecycle);
  const canEditCurriculum = CURRICULUM_STATES.includes(course.lifecycle);
  const canDelete = DELETION_STATES.includes(course.lifecycle);
  const lessonCount = course.chapters.reduce((total, chapter) => total + chapter.lessons.length, 0);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <Link href="/instructor/courses" className="text-sm text-ink-secondary hover:text-ink-primary">
        ← Your courses
      </Link>

      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{course.title}</h1>
        <span className="rounded-full border border-surface-line px-3 py-1 text-xs capitalize text-ink-secondary">
          {course.lifecycle}
        </span>
        <span className="rounded-full border border-surface-line px-3 py-1 text-xs capitalize text-ink-secondary">
          {course.moderation === 'none' ? 'Not submitted' : course.moderation}
        </span>
      </div>
      <p className="mt-1 text-xs text-ink-muted">
        {course.categoryName} · {course.level} · {course.language} · {course.chapters.length} chapters ·{' '}
        {lessonCount} lessons
      </p>

      {ok && <p className="mt-3 text-sm text-ember-from">{ok}</p>}
      {error && (
        <p role="alert" className="mt-3 text-sm text-ink-secondary">
          {error}
        </p>
      )}

      <section aria-labelledby="readiness" className="mt-6 rounded-card border border-surface-line p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="readiness" className="text-lg font-semibold">
            Ready to submit
          </h2>
          <span
            className={`rounded-full px-3 py-1 text-xs ${
              readiness.ready ? 'bg-surface-raised text-ink-secondary' : 'border border-surface-line text-ink-muted'
            }`}
          >
            {readiness.ready
              ? 'All checks pass'
              : `${readiness.blocked.length} ${readiness.blocked.length === 1 ? 'item' : 'items'} left`}
          </span>
        </div>

        <ul className="mt-3 grid gap-1 text-sm">
          {readiness.items.map((item) => (
            <li key={item.id} className="flex gap-2">
              <span aria-hidden="true" className={item.ready ? 'text-ember-from' : 'text-ink-muted'}>
                {item.ready ? '✓' : '○'}
              </span>
              <span className={item.ready ? 'text-ink-secondary' : ''}>
                {item.label}
                {!item.ready && item.detail && (
                  <span className="block text-xs text-ink-muted">{item.detail}</span>
                )}
              </span>
            </li>
          ))}
        </ul>

        {course.lifecycle === 'draft' && (
          <form action={submitOwnedCourse} className="mt-4 flex flex-wrap items-center gap-3">
            <input type="hidden" name="courseId" value={course.id} />
            <button type="submit" className="btn-primary !py-2.5" disabled={!readiness.ready}>
              Submit for review
            </button>
            <p className="text-xs text-ink-muted">
              {readiness.ready
                ? 'A moderator reviews the course and records a decision with a reason.'
                : 'Clear every item above to submit.'}
            </p>
          </form>
        )}

        {course.lifecycle === 'submitted' && (
          <p className="mt-4 text-sm text-ink-secondary">
            {course.moderation === 'pending' ? (
              <>
                With the reviewers since {shortDate(review?.submittedAt ?? null, timeZone)}. The course stays
                read-only until the decision.
              </>
            ) : course.moderation === 'approved' ? (
              'Approved. An administrator publishes it from the course console.'
            ) : (
              'Waiting for the next step.'
            )}
          </p>
        )}

        {history.length > 0 && (
          <div className="mt-4 rounded border border-surface-line/60 p-4 text-sm">
            <h3 className="text-sm font-medium">Review history</h3>
            <ul className="mt-2 space-y-2">
              {history.map((entry) => (
                <li key={`${entry.decidedAt}-${entry.decision}`}>
                  <p className="font-medium capitalize">
                    {entry.decision.replace('_', ' ')} · {shortDate(entry.decidedAt, timeZone)}
                  </p>
                  {entry.reason && <p className="text-ink-secondary">{entry.reason}</p>}
                </li>
              ))}
            </ul>
            {returned && (
              <p className="mt-2 text-xs text-ink-muted">
                Fix the points above and submit again — there is no cooling period.
              </p>
            )}
          </div>
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">Details</h2>
        <p className="mt-1 text-sm text-ink-secondary">
          Metadata can be corrected after publication; the curriculum below cannot.
        </p>
        <CourseMetadataForm
          course={course}
          categories={categories.map((category) => ({ id: category.id, name: category.name }))}
          editable={canEditMetadata}
        />
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">Curriculum</h2>
        <p className="mt-1 text-sm text-ink-secondary">
          {canEditCurriculum
            ? 'Add chapters in teaching order, then lessons inside them. Deleting a chapter also deletes its lessons.'
            : `A ${course.lifecycle} course keeps its curriculum: unpublish it to add, rename or remove chapters and lessons.`}

        {canEditCurriculum && (
          <p className={reReviewOnSave ? 'mt-2 text-sm font-medium text-ink-primary' : 'mt-2 text-sm text-ink-muted'}>
            {reReviewOnSave
              ? 'This course is published: saving a structural change here sends it back for review and takes it out of the catalogue until it is approved and published again. Metadata edits do not.'
              : course.lifecycle === 'submitted'
                ? 'This course is with the reviewers; changes made now are judged by that review.'
                : 'Structural changes are saved as you make them.'}
          </p>
        )}
        </p>

        {course.chapters.map((chapter) => (
          <article key={chapter.id} className="mt-5 rounded-card border border-surface-line p-5">
            <div className="flex flex-wrap items-end gap-3">
              <form action={renameOwnedChapter} className="flex flex-1 flex-wrap items-end gap-2">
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
                  <form action={moveOwnedChapter}>
                    <input type="hidden" name="courseId" value={course.id} />
                    <input type="hidden" name="chapterId" value={chapter.id} />
                    <input type="hidden" name="direction" value="up" />
                    <button type="submit" className="btn-ghost !px-3 !py-2 text-xs" aria-label={`Move ${chapter.title} up`}>
                      ↑
                    </button>
                  </form>
                  <form action={moveOwnedChapter}>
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
                <details key={lesson.id} className="mt-2 rounded border border-surface-line/60 px-3 py-2">
                  <summary className="cursor-pointer text-sm">
                    <span className="text-ink-muted">{lesson.position}.</span> {lesson.title}
                    <span className="ml-2 text-xs capitalize text-ink-muted">{lesson.type}</span>
                  </summary>

                  <LessonEditor courseId={course.id} lesson={lesson} editable={canEditCurriculum} />

                  {canDelete && (
                    <details className="mt-3">
                      <summary className="cursor-pointer text-xs text-ink-muted">Delete lesson</summary>
                      <form action={removeOwnedLesson} className="mt-2 flex flex-wrap items-end gap-2">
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
                <form action={addOwnedLesson} className="mt-3">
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
                <form action={removeOwnedChapter} className="mt-2 flex flex-wrap items-end gap-2">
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
          <form action={addOwnedChapter} className="mt-6 flex flex-wrap items-end gap-2">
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
    </div>
  );
}
