import Link from 'next/link';
import { redirect } from 'next/navigation';
import { changeCourseLifecycle } from '../actions';
import { AdminPageHeader, badgeFor, filterPill } from '@/components/admin/admin-ui';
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
      <AdminPageHeader
        title="Courses"
        description="Review, publish and archive courses across the platform."
        actions={
          authoring ? (
            <Link
              href="/admin/courses/new"
              className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-0.5"
            >
              New course <span aria-hidden="true">→</span>
            </Link>
          ) : null
        }
      />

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

      <nav aria-label="Filter by lifecycle" className="mt-5 flex flex-wrap gap-2">
        {FILTERS.map((filter) => (
          <Link
            key={filter}
            href={`/admin/courses?lifecycle=${filter}`}
            className={`rounded-full border px-3 py-1.5 text-sm capitalize transition-colors ${filterPill(lifecycle === filter)}`}
          >
            {filter}
          </Link>
        ))}
      </nav>

      {reviewing && (
        <section className="mt-8">
          <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
            <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
            Awaiting review
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Oldest submission first. Approving leaves the course submitted until an administrator
            publishes it; rejecting or requesting changes returns it to the owner with the reason.
          </p>
          <CourseReviewQueue courses={queue} />
        </section>
      )}

      {reviewing && (
        <h2 className="mt-10 flex items-center gap-2 text-xl font-extrabold tracking-tight">
          <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
          Submitted, not awaiting review
        </h2>
      )}

      <div
        role="region"
        aria-label="Courses table"
        tabIndex={0}
        className="mt-6 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Courses with lifecycle, moderation state and learner counts</caption>
          <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Course</th>
              <th scope="col" className="px-4 py-3">Lifecycle</th>
              <th scope="col" className="px-4 py-3">Moderation</th>
              <th scope="col" className="px-4 py-3">Lessons</th>
              <th scope="col" className="px-4 py-3">Learners</th>
              <th scope="col" className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {tableCourses.map((course) => (
              <tr key={course.id}>
                <td className="px-4 py-3">
                  {authoring ? (
                    <Link href={`/admin/courses/${course.id}`} className="font-semibold hover:text-ember-from">
                      {course.title}
                    </Link>
                  ) : (
                    <span className="font-semibold">{course.title}</span>
                  )}
                  <p className="text-xs text-ink-muted">
                    {course.ownerType} · {course.slug} ·{' '}
                    <Link href={`/courses/${course.slug}`} className="hover:text-ink-secondary">
                      view listing
                    </Link>
                  </p>
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold capitalize ${badgeFor(course.lifecycle)}`}>
                    {course.lifecycle}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold capitalize ${badgeFor(course.moderation)}`}>
                    {course.moderation}
                  </span>
                </td>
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
                        className="rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1 text-xs"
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
                        className="w-28 rounded-lg border border-white/10 bg-surface-base/60 px-2 py-1 text-xs placeholder:text-ink-muted"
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
