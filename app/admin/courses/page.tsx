import Link from 'next/link';
import { redirect } from 'next/navigation';
import { changeCourseLifecycle } from '../actions';
import { canAuthor } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { listCourses } from '@/modules/admin';

/** Course operations (SN-FS-ADM-F30…F32). Publishing needs approval and at least one lesson. */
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
            {courses.map((course) => (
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
                </td>
              </tr>
            ))}
            {courses.length === 0 && (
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
