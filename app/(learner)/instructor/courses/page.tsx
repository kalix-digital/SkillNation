import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getPageActor } from '@/lib/auth/page-actor';
import { getOwnedCourses } from '@/modules/instructor';

export const metadata = { title: 'Your courses' };

/** Owned course list (SN-UIS-001 §7, SN-API-042). Each row opens the P10-3 editor. */
export const dynamic = 'force-dynamic';

const LIFECYCLE_BADGE: Record<string, string> = {
  published: 'bg-[#34D399]/20 text-[#6EE7B7]',
  draft: 'bg-white/10 text-ink-secondary',
  submitted: 'bg-[#FBBF24]/20 text-[#FCD34D]',
  unpublished: 'bg-white/10 text-ink-secondary',
};

const MODERATION_BADGE: Record<string, string> = {
  approved: 'bg-[#34D399]/20 text-[#6EE7B7]',
  pending: 'bg-[#38C6F4]/20 text-[#7DD3FC]',
  changes_requested: 'bg-[#FBBF24]/20 text-[#FCD34D]',
  rejected: 'bg-red-500/20 text-red-300',
  none: 'bg-white/10 text-ink-muted',
};

export default async function InstructorCoursesPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/instructor/courses');
  if (actor.instructorStatus !== 'approved') redirect('/instructor');

  const outcome = await getOwnedCourses(actor.id);
  const courses = outcome.ok ? outcome.value : [];
  const published = courses.filter((course) => course.lifecycle === 'published').length;
  const learners = courses.reduce((total, course) => total + course.learners, 0);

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
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Your courses</h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-white/75">
              Build, edit and publish the courses you teach. {courses.length} {courses.length === 1 ? 'course' : 'courses'} in total.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/instructor"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              Overview
            </Link>
            <Link
              href="/instructor/courses/new"
              className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-0.5"
            >
              New course <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>

      <section aria-label="Course summary" className="mt-6 grid gap-4 min-[480px]:grid-cols-3">
        {[
          { label: 'All courses', value: courses.length, tone: 'bg-[linear-gradient(140deg,#A855F7_0%,#6D28D9_100%)]' },
          { label: 'Published', value: published, tone: 'bg-[linear-gradient(140deg,#34D399_0%,#0E9F5B_100%)]' },
          { label: 'Learners', value: learners, tone: 'bg-[linear-gradient(140deg,#FB923C_0%,#EA580C_100%)]' },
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

      {!outcome.ok && (
        <p role="alert" className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          Your courses could not be loaded just now. Try again in a moment.
        </p>
      )}

      {courses.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/80 p-10 text-center">
          <p className="text-lg font-bold">You do not own any courses yet</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-ink-secondary">
            Create a draft, add chapters and lessons, then submit it for review.
          </p>
          <Link
            href="/instructor/courses/new"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-5 py-2.5 text-sm font-bold text-white"
          >
            Create a course <span aria-hidden="true">→</span>
          </Link>
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Your courses">
          {courses.map((course) => (
            <li
              key={course.id}
              className="flex flex-col rounded-2xl border border-white/10 bg-surface-raised/80 p-5 transition-colors hover:border-white/25"
            >
              <div className="flex items-start justify-between gap-2">
                <h2 className="line-clamp-2 text-sm font-bold leading-snug">
                  <Link href={`/instructor/courses/${course.id}`} className="hover:underline">
                    {course.title}
                  </Link>
                </h2>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold capitalize ${
                    LIFECYCLE_BADGE[course.lifecycle] ?? 'bg-white/10 text-ink-secondary'
                  }`}
                >
                  {course.lifecycle}
                </span>
              </div>
              <p className="mt-1 text-xs text-ink-muted">
                {course.lifecycle === 'published' ? (
                  <Link href={`/courses/${course.slug}`} className="hover:text-ink-secondary">
                    View listing →
                  </Link>
                ) : (
                  course.slug
                )}
              </p>

              <div className="mt-3 flex flex-wrap gap-1.5">
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize ${
                    MODERATION_BADGE[course.moderation] ?? 'bg-white/10 text-ink-muted'
                  }`}
                >
                  {course.moderation === 'none' ? 'Not submitted' : course.moderation.replace('_', ' ')}
                </span>
              </div>

              <dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-surface-base/50 p-3 text-center">
                <div>
                  <dt className="text-[10px] uppercase tracking-wide text-ink-muted">Lessons</dt>
                  <dd className="mt-0.5 text-sm font-bold">{course.lessons}</dd>
                </div>
                <div className="border-x border-white/10">
                  <dt className="text-[10px] uppercase tracking-wide text-ink-muted">Learners</dt>
                  <dd className="mt-0.5 text-sm font-bold">{course.learners}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-wide text-ink-muted">Done</dt>
                  <dd className="mt-0.5 text-sm font-bold">{course.completions}</dd>
                </div>
              </dl>

              <div className="mt-4">
                <div className="flex items-center justify-between text-[11px] text-ink-secondary">
                  <span>Avg. progress</span>
                  <span className="font-semibold text-ink-primary">{course.averagePercent}%</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-line">
                  <div
                    className="h-full rounded-full bg-[linear-gradient(90deg,#A855F7_0%,#6D28D9_100%)]"
                    style={{ width: `${course.averagePercent}%` }}
                  />
                </div>
              </div>

              <Link
                href={`/instructor/courses/${course.id}`}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(120deg,#8B5CF6_0%,#6D28D9_100%)] px-4 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90"
              >
                Edit course <span aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
