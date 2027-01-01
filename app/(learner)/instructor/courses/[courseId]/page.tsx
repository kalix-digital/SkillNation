import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { LessonFields } from '@/components/admin/lesson-fields';
import { CourseAccessPanel } from '@/components/instructor/course-access-panel';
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
import { getCourseAccessSettings } from '@/modules/private-courses';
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

const FIELD =
  'mt-1 w-full rounded-xl border border-line-strong bg-surface-base px-4 py-2.5 text-sm text-ink-primary';
const LABEL = 'text-xs font-semibold uppercase tracking-wide text-ink-muted';
const CARD = 'rounded-2xl border border-white/10 bg-surface-raised/80 p-5';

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

function lifecycleBadge(lifecycle: string): string {
  if (lifecycle === 'published') return 'bg-[#34D399]/20 text-[#6EE7B7]';
  if (lifecycle === 'submitted') return 'bg-[#FBBF24]/20 text-[#FCD34D]';
  return 'bg-white/10 text-ink-secondary';
}

function moderationBadge(moderation: string): string {
  if (moderation === 'approved') return 'bg-[#34D399]/20 text-[#6EE7B7]';
  if (moderation === 'pending') return 'bg-[#38C6F4]/20 text-[#7DD3FC]';
  if (moderation === 'changes_requested') return 'bg-[#FBBF24]/20 text-[#FCD34D]';
  if (moderation === 'rejected') return 'bg-red-500/20 text-red-300';
  return 'bg-white/10 text-ink-muted';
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
  const accessSettings = await getCourseAccessSettings(actor.id, course.id).catch(() => null);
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
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href="/instructor/courses"
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-surface-raised/70 px-4 py-2 text-xs font-semibold text-ink-secondary transition-colors hover:text-ink-primary"
        >
          ← Your courses
        </Link>
        <Link
          href={`/instructor/courses/${course.id}/quiz`}
          className="inline-flex items-center gap-2 rounded-full border border-violet-accent/40 bg-surface-raised/70 px-4 py-2 text-xs font-semibold text-violet-accent transition-colors hover:bg-surface-overlay"
        >
          Course quiz
        </Link>
      </div>

      <section className="relative mt-4 overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_52%,#2E1A5E_100%)] p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(255,122,24,0.4)_0%,rgba(10,10,15,0)_70%)]"
        />
        <div className="relative z-10">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-accent">Course editor</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{course.title}</h1>
            <span className={`rounded-full px-3 py-1 text-[10px] font-bold capitalize ${lifecycleBadge(course.lifecycle)}`}>
              {course.lifecycle}
            </span>
            <span
              className={`rounded-full px-3 py-1 text-[10px] font-bold capitalize ${moderationBadge(course.moderation)}`}
            >
              {course.moderation === 'none' ? 'Not submitted' : course.moderation.replace('_', ' ')}
            </span>
          </div>
          <p className="mt-2 text-xs text-white/65">
            {course.categoryName} · {course.level} · {course.language} · {course.chapters.length} chapters ·{' '}
            {lessonCount} lessons
          </p>
        </div>
      </section>

      {ok && (
        <p role="status" className="mt-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          {ok}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      )}

      <section aria-labelledby="readiness" className={`mt-6 ${CARD}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="readiness" className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
            <span aria-hidden="true" className="h-1.5 w-7 rounded-full bg-ember-gradient" />
            Ready to submit
          </h2>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              readiness.ready
                ? 'bg-[#34D399]/20 text-[#6EE7B7]'
                : 'border border-white/15 text-ink-muted'
            }`}
          >
            {readiness.ready
              ? 'All checks pass'
              : `${readiness.blocked.length} ${readiness.blocked.length === 1 ? 'item' : 'items'} left`}
          </span>
        </div>

        <ul className="mt-4 grid gap-2 text-sm">
          {readiness.items.map((item) => (
            <li
              key={item.id}
              className={`flex gap-3 rounded-xl border px-3 py-2.5 ${
                item.ready
                  ? 'border-[#34D399]/25 bg-[#34D399]/5'
                  : 'border-white/10 bg-surface-base/50'
              }`}
            >
              <span
                aria-hidden="true"
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                  item.ready ? 'bg-[#34D399] text-[#06281C]' : 'border border-white/20 text-ink-muted'
                }`}
              >
                {item.ready ? '✓' : '○'}
              </span>
              <span className={item.ready ? 'text-ink-secondary' : 'text-ink-primary'}>
                {item.label}
                {!item.ready && item.detail && (
                  <span className="block text-xs text-ink-muted">{item.detail}</span>
                )}
              </span>
            </li>
          ))}
        </ul>

        {course.lifecycle === 'draft' && (
          <form action={submitOwnedCourse} className="mt-5 flex flex-wrap items-center gap-3">
            <input type="hidden" name="courseId" value={course.id} />
            <button
              type="submit"
              className="inline-flex items-center justify-center rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!readiness.ready}
            >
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
          <p className="mt-5 rounded-xl border border-white/10 bg-surface-base/50 px-4 py-3 text-sm text-ink-secondary">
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
          <div className="mt-5 rounded-xl border border-white/10 bg-surface-base/50 p-4 text-sm">
            <h3 className="text-sm font-bold">Review history</h3>
            <ul className="mt-3 space-y-3">
              {history.map((entry) => (
                <li key={`${entry.decidedAt}-${entry.decision}`} className="border-l-2 border-violet-accent/40 pl-3">
                  <p className="font-semibold capitalize">
                    {entry.decision.replace('_', ' ')} · {shortDate(entry.decidedAt, timeZone)}
                  </p>
                  {entry.reason && <p className="mt-0.5 text-ink-secondary">{entry.reason}</p>}
                </li>
              ))}
            </ul>
            {returned && (
              <p className="mt-3 text-xs text-ink-muted">
                Fix the points above and submit again — there is no cooling period.
              </p>
            )}
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
          <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
          Details
        </h2>
        <p className="mt-2 text-sm text-ink-secondary">
          Metadata can be corrected after publication; the curriculum below cannot.
        </p>
        <CourseMetadataForm
          course={course}
          categories={categories.map((category) => ({ id: category.id, name: category.name }))}
          editable={canEditMetadata}
        />
      </section>

      <section className="mt-8" aria-labelledby="private-access-heading">
        <h2 id="private-access-heading" className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
          <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
          Private access
        </h2>
        <p className="mt-2 text-sm text-ink-secondary">
          Keep this course public, share it by link, or limit it to a student list. Changes here do
          not change the price.
        </p>
        <CourseAccessPanel
          courseId={course.id}
          courseLive={course.lifecycle === 'published' && course.moderation === 'approved'}
          settings={accessSettings}
        />
      </section>

      <section className="mt-8">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
          <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
          Curriculum
        </h2>
        <p className="mt-2 text-sm text-ink-secondary">
          {canEditCurriculum
            ? 'Add chapters in teaching order, then lessons inside them. Deleting a chapter also deletes its lessons.'
            : `A ${course.lifecycle} course keeps its curriculum: unpublish it to add, rename or remove chapters and lessons.`}
        </p>

        {canEditCurriculum && (
          <p
            className={
              reReviewOnSave
                ? 'mt-2 rounded-xl border border-[#FBBF24]/30 bg-[#FBBF24]/10 px-4 py-3 text-sm text-[#FCD34D]'
                : 'mt-2 text-sm text-ink-muted'
            }
          >
            {reReviewOnSave
              ? 'This course is published: saving a structural change here sends it back for review and takes it out of the catalogue until it is approved and published again. Metadata edits do not.'
              : course.lifecycle === 'submitted'
                ? 'This course is with the reviewers; changes made now are judged by that review.'
                : 'Structural changes are saved as you make them.'}
          </p>
        )}

        {course.chapters.map((chapter) => (
          <article key={chapter.id} className={`mt-5 ${CARD}`}>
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
                  <button
                    type="submit"
                    className="rounded-full border border-white/15 bg-surface-raised px-4 py-2.5 text-xs font-semibold text-ink-primary transition-colors hover:bg-surface-overlay"
                  >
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
                    <button
                      type="submit"
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-surface-raised text-sm text-ink-primary transition-colors hover:bg-surface-overlay"
                      aria-label={`Move ${chapter.title} up`}
                    >
                      ↑
                    </button>
                  </form>
                  <form action={moveOwnedChapter}>
                    <input type="hidden" name="courseId" value={course.id} />
                    <input type="hidden" name="chapterId" value={chapter.id} />
                    <input type="hidden" name="direction" value="down" />
                    <button
                      type="submit"
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-surface-raised text-sm text-ink-primary transition-colors hover:bg-surface-overlay"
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
                <p className="rounded-xl border border-dashed border-white/10 px-4 py-4 text-sm text-ink-muted">
                  No lessons in this chapter yet.
                </p>
              )}

              {chapter.lessons.map((lesson) => (
                <details key={lesson.id} className="mt-2 rounded-xl border border-white/10 bg-surface-base/50 px-4 py-3">
                  <summary className="cursor-pointer text-sm font-medium">
                    <span className="text-ink-muted">{lesson.position}.</span> {lesson.title}
                    <span className="ml-2 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-secondary">
                      {lesson.type}
                    </span>
                  </summary>

                  <LessonEditor courseId={course.id} lesson={lesson} editable={canEditCurriculum} />

                  {canDelete && (
                    <details className="mt-4">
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
                        <button
                          type="submit"
                          className="rounded-full border border-red-500/40 px-4 py-2.5 text-xs font-semibold text-red-300 transition-colors hover:bg-red-500/10"
                        >
                          Delete lesson
                        </button>
                      </form>
                    </details>
                  )}
                </details>
              ))}
            </div>

            {canEditCurriculum && (
              <details className="mt-4 rounded-xl border border-white/10 bg-surface-base/50 px-4 py-3">
                <summary className="cursor-pointer text-sm font-semibold text-ink-secondary">Add lesson</summary>
                <form action={addOwnedLesson} className="mt-3">
                  <input type="hidden" name="courseId" value={course.id} />
                  <input type="hidden" name="chapterId" value={chapter.id} />
                  <LessonFields />
                  <button
                    type="submit"
                    className="mt-4 inline-flex items-center justify-center rounded-full bg-[linear-gradient(120deg,#8B5CF6_0%,#6D28D9_100%)] px-5 py-2.5 text-xs font-bold text-white"
                  >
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
                  <button
                    type="submit"
                    className="rounded-full border border-red-500/40 px-4 py-2.5 text-xs font-semibold text-red-300 transition-colors hover:bg-red-500/10"
                  >
                    Delete chapter and its lessons
                  </button>
                </form>
              </details>
            )}
          </article>
        ))}

        {canEditCurriculum && (
          <form
            action={addOwnedChapter}
            className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-white/10 bg-surface-raised/80 p-5"
          >
            <input type="hidden" name="courseId" value={course.id} />
            <label className="min-w-56 flex-1">
              <span className={LABEL}>New chapter title</span>
              <input name="title" required minLength={2} maxLength={120} className={FIELD} />
            </label>
            <button
              type="submit"
              className="inline-flex items-center justify-center rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-0.5"
            >
              Add chapter
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
