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
  const completedCount = students.filter((student) => student.completedAt).length;
  const averagePercent =
    students.length > 0
      ? Math.round(students.reduce((total, student) => total + student.percent, 0) / students.length)
      : 0;

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_52%,#2E1A5E_100%)] p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(255,122,24,0.4)_0%,rgba(10,10,15,0)_70%)]"
        />
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-accent">Instructor</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Students</h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-white/75">
              See how learners are progressing in your courses. Only progress is shown — no contact
              details.
            </p>
          </div>
          <Link
            href="/instructor"
            className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
          >
            Overview
          </Link>
        </div>
      </section>

      <section aria-label="Student summary" className="mt-6 grid gap-4 min-[480px]:grid-cols-3">
        {[
          { label: 'Enrolments', value: students.length, tone: 'bg-[linear-gradient(140deg,#A855F7_0%,#6D28D9_100%)]' },
          { label: 'Completed', value: completedCount, tone: 'bg-[linear-gradient(140deg,#34D399_0%,#0E9F5B_100%)]' },
          { label: 'Average progress', value: `${averagePercent}%`, tone: 'bg-[linear-gradient(140deg,#FB923C_0%,#EA580C_100%)]' },
        ].map((tile) => (
          <div
            key={tile.label}
            className="flex items-center gap-4 rounded-2xl border border-white/10 bg-surface-raised/80 p-4"
          >
            <span className={`h-10 w-1.5 shrink-0 rounded-full ${tile.tone}`} />
            <span>
              <span className="block text-xs text-ink-secondary">{tile.label}</span>
              <span className="block text-2xl font-extrabold tracking-tight">{tile.value}</span>
            </span>
          </div>
        ))}
      </section>

      <form
        method="get"
        className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-white/10 bg-surface-raised/80 p-4"
      >
        {/* A long course title in the select used to push the row 59 px past a 360 px screen. */}
        <label className="flex w-full min-w-0 flex-col gap-1 text-sm sm:w-auto">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Course</span>
          <select
            name="course"
            defaultValue={selected ?? ''}
            className="w-full max-w-full rounded-xl border border-line-strong bg-surface-base px-4 py-2.5 text-sm sm:w-auto"
          >
            <option value="">All your courses</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="inline-flex items-center justify-center rounded-full bg-[linear-gradient(120deg,#8B5CF6_0%,#6D28D9_100%)] px-5 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90"
        >
          Apply filter
        </button>
      </form>

      {!outcome.ok && (
        <p role="alert" className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          Your student list could not be loaded just now. Try again in a moment.
        </p>
      )}

      <div
        role="region"
        aria-label="Students table"
        tabIndex={0}
        className="mt-6 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Learners enrolled in your courses with their progress</caption>
          <thead className="border-b border-white/10 text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Learner</th>
              <th scope="col" className="px-4 py-3">Course</th>
              <th scope="col" className="px-4 py-3">Progress</th>
              <th scope="col" className="px-4 py-3">Enrolled</th>
              <th scope="col" className="px-4 py-3">Completed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {students.map((student) => (
              <tr key={`${student.courseId}-${student.learner}-${student.enrolledAt}`} className="transition-colors hover:bg-white/[0.03]">
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(140deg,#A855F7_0%,#6D28D9_100%)] text-[11px] font-bold text-white"
                    >
                      {student.learner.trim().slice(0, 1).toUpperCase() || '?'}
                    </span>
                    <span className="font-medium">{student.learner}</span>
                  </span>
                </td>
                <td className="px-4 py-3 text-ink-secondary">{student.courseTitle}</td>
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
                        className="h-full rounded-full bg-[linear-gradient(90deg,#A855F7_0%,#6D28D9_100%)]"
                        style={{ width: `${student.percent}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-ink-primary">{student.percent}%</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-ink-secondary">{day(student.enrolledAt, timeZone)}</td>
                <td className="px-4 py-3">
                  {student.completedAt ? (
                    <span className="rounded-full bg-[#34D399]/20 px-2.5 py-1 text-[10px] font-bold text-[#6EE7B7]">
                      {day(student.completedAt, timeZone)}
                    </span>
                  ) : (
                    <span className="text-ink-muted">—</span>
                  )}
                </td>
              </tr>
            ))}
            {students.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-ink-secondary">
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
