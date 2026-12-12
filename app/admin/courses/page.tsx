import Link from 'next/link';
import { redirect } from 'next/navigation';
import { changeCourseLifecycle } from '../actions';
import { CourseReviewQueue } from '@/components/admin/course-review-queue';
import { canAuthor, canModerate, canPublish } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { listCourses } from '@/modules/admin';
import { listCourseReviewQueue } from '@/modules/moderation';

export const metadata = { title: 'Courses · Admin' };

/**
 * Course operations (SN-FS-ADM-F30…F32, SN-CMS-001 §5.6). The `submitted` filter is the review queue:
 * courses waiting on a decision are listed with the reviewer's action, and the ones already decided
 * keep the publication control, which only an Administrator or Course Manager sees (G5, D13).
 */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const FILTERS = ['all', 'draft', 'submitted', 'published', 'unpublished', 'archived'];

export default async function AdminCoursesPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const lifecycle = (Array.isArray(params.lifecycle) ? params.lifecycle[0] : params.lifecycle) ?? 'all';
  const ok = Array.isArray(params.ok) ? params.ok[0] : params.ok;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;

  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin/courses');

  const result = await listCourses(actor.id, { lifecycle });
  const courses = result.ok ? result.courses : [];
  // Authoring endpoints and the editor are closed to moderators, who review rather than write.
  const authoring = canAuthor(actor);
  // Publication is Administrator and Course Manager (SN-CMS-001 D13); moderators only decide.
  const publishing = canPublish(actor);
  const reviewing = lifecycle === 'submitted' && canModerate(actor);
  const queue = reviewing ? await listCourseReviewQueue(actor.id) : [];
  const waiting = new Set(queue.map((course) => course.id));
  const tableCourses = reviewing ? courses.filter((course) => !waiting.has(course.id)) : courses;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Courses</h1>
        {authoring && (
          <Link href="/admin/courses/new" className="btn-primary !py-2 text-sm">
            New course
          </Link>
        )}
      </div>

      {ok && <p className="mt-3 text-sm text-ember-from">{ok}</p>}
      {error && (
        <p role="alert" className="mt-3 text-sm text-ink-secondary">
          {error}
        </p>
      )}

      <nav aria-label="Filter by lifecycle" className="mt-5 flex flex-wrap gap-2">
        {FILTERS.map((filter) => (
          <Link
            key={filter}
            href={`/admin/courses?lifecycle=${filter}`}
            className={`rounded-full border px-3 py-1.5 text-sm capitalize ${
              lifecycle === filter
                ? 'border-ember-from text-ink-primary'
                : 'border-surface-line text-ink-secondary'
            }`}
          >
            {filter}
          </Link>
        ))}
      </nav>

      {reviewing && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Awaiting review</h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Oldest submission first. Approving leaves the course submitted until an administrator
            publishes it; rejecting or requesting changes returns it to the owner with the reason.
          </p>
          <CourseReviewQueue courses={queue} />
        </section>
      )}

      {reviewing && <h2 className="mt-10 text-lg font-semibold">Submitted, not awaiting review</h2>}

      <div
        role="region"
        aria-label="Courses table"
        tabIndex={0}
        className="mt-6 overflow-x-auto rounded-card border border-surface-line"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Courses with lifecycle, moderation state and learner counts</caption>
          <thead className="bg-surface-raised text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Course</th>
              <th scope="col" className="px-4 py-3">Lifecycle</th>
              <th scope="col" className="px-4 py-3">Moderation</th>
              <th scope="col" className="px-4 py-3">Lessons</th>
              <th scope="col" className="px-4 py-3">Learners</th>
              <th scope="col" className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-line">
            {tableCourses.map((course) => (
              <tr key={course.id}>
                <td className="px-4 py-3">
                  {authoring ? (
                    <Link href={`/admin/courses/${course.id}`} className="font-medium hover:text-ember-from">
                      {course.title}
                    </Link>
                  ) : (
                    <span className="font-medium">{course.title}</span>
                  )}
                  <p className="text-xs text-ink-muted">
                    {course.ownerType} · {course.slug} ·{' '}
                    <Link href={`/courses/${course.slug}`} className="hover:text-ink-secondary">
                      view listing
                    </Link>
                  </p>
                </td>
                <td className="px-4 py-3 capitalize">{course.lifecycle}</td>
                <td className="px-4 py-3 capitalize">{course.moderation}</td>
                <td className="px-4 py-3">{course.lessonCount}</td>
                <td className="px-4 py-3">{course.enrolments}</td>
                <td className="px-4 py-3">
                  {publishing ? (
                  <form action={changeCourseLifecycle} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="courseId" value={course.id} />
                    <select
                      name="action"
                      defaultValue={course.lifecycle === 'published' ? 'unpublish' : 'publish'}
                      aria-label={`Action for ${course.title}`}
                      className="rounded border border-line-strong bg-surface-raised px-2 py-1 text-xs"
                    >
                      <option value="publish">publish</option>
                      <option value="unpublish">unpublish</option>
                      <option value="archive">archive</option>
                    </select>
                    <input
                      name="reason"
                      required
                      minLength={3}
                      placeholder="Reason"
                      aria-label={`Reason for ${course.title}`}
                      className="w-28 rounded border border-line-strong bg-surface-raised px-2 py-1 text-xs"
                    />
                    <button type="submit" className="btn-ghost !px-3 !py-1 text-xs">
                      Apply
                    </button>
                  </form>
                  ) : (
                    <span className="text-xs text-ink-muted">
                      Publication is open to an Administrator or Course Manager.
                    </span>
                  )}
                </td>
              </tr>
            ))}
            {tableCourses.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-ink-secondary">
                  No courses in this state.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
