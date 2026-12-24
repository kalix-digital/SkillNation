import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getPageActor } from '@/lib/auth/page-actor';
import { formatInstant } from '@/lib/time/format';
import { pageTimeZone } from '@/lib/time/server';
import { getOwnedCourses, listOwnStudents } from '@/modules/instructor';

export const metadata = { title: 'Students' };

/** Student list (SN-FS-IM-F10, SN-UIS-001 §7): progress only, no contact details. */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function day(iso: string, timeZone: string | null): string {
  return formatInstant(iso, { day: 'numeric', month: 'short', year: 'numeric' }, 'en-GB', timeZone);
}

export default async function InstructorStudentsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const requested = Array.isArray(params.course) ? params.course[0] : params.course;

  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/instructor/students');
  if (actor.instructorStatus !== 'approved') redirect('/instructor');
  const timeZone = await pageTimeZone();

  const coursesOutcome = await getOwnedCourses(actor.id);
  const courses = coursesOutcome.ok ? coursesOutcome.value : [];

  // The filter is resolved against the courses the database says this instructor owns, so an id
  // that is not theirs behaves like no filter rather than being echoed back.
  const selected = courses.some((course) => course.id === requested) ? requested : null;

  const outcome = await listOwnStudents(actor.id, { courseId: selected });
  const students = outcome.ok ? outcome.value : [];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Students</h1>
        <Link className="btn-ghost !py-2 text-sm" href="/instructor">
          Back to overview
        </Link>
      </div>

      <form method="get" className="mt-5 flex flex-wrap items-end gap-3">
        {/* A long course title in the select used to push the row 59 px past a 360 px screen. */}
        <label className="flex w-full min-w-0 flex-col gap-1 text-sm sm:w-auto">
          <span className="text-xs text-ink-muted">Course</span>
          <select
            name="course"
            defaultValue={selected ?? ''}
            className="w-full max-w-full rounded border border-line-strong bg-surface-raised px-3 py-2 text-sm sm:w-auto"
          >
            <option value="">All your courses</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn-ghost !py-2 text-sm">
          Apply filter
        </button>
      </form>

      {!outcome.ok && (
        <p role="alert" className="mt-4 text-sm text-ink-secondary">
          Your student list could not be loaded just now. Try again in a moment.
        </p>
      )}

      <div
        role="region"
        aria-label="Students table"
        tabIndex={0}
        className="mt-6 overflow-x-auto rounded-card border border-surface-line"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Learners enrolled in your courses with their progress</caption>
          <thead className="bg-surface-raised text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Learner</th>
              <th scope="col" className="px-4 py-3">Course</th>
              <th scope="col" className="px-4 py-3">Progress</th>
              <th scope="col" className="px-4 py-3">Enrolled</th>
              <th scope="col" className="px-4 py-3">Completed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-line">
            {students.map((student) => (
              <tr key={`${student.courseId}-${student.learner}-${student.enrolledAt}`}>
                <td className="px-4 py-3 font-medium">{student.learner}</td>
                <td className="px-4 py-3">{student.courseTitle}</td>
                <td className="px-4 py-3">
                  <div className="flex min-w-[8rem] items-center gap-2">
                    <div
                      className="h-1.5 w-full overflow-hidden rounded-full bg-surface-line"
                      role="progressbar"
                      aria-label={`Progress for ${student.learner} in ${student.courseTitle}`}
                      aria-valuenow={student.percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className="h-full rounded-full bg-ember-from"
                        style={{ width: `${student.percent}%` }}
                      />
                    </div>
                    <span className="text-xs text-ink-secondary">{student.percent}%</span>
                  </div>
                </td>
                <td className="px-4 py-3">{day(student.enrolledAt, timeZone)}</td>
                <td className="px-4 py-3">
                  {student.completedAt ? day(student.completedAt, timeZone) : '—'}
                </td>
              </tr>
            ))}
            {students.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-ink-secondary">
                  {courses.length === 0
                    ? 'You do not own any courses yet.'
                    : 'No learners are enrolled in this selection yet.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
