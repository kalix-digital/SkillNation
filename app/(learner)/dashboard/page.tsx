import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ResendVerification } from '@/components/auth/resend-verification';
import { CourseCard } from '@/components/catalogue/course-card';
import { ProgressBar } from '@/components/learning/progress-bar';
import { NotificationList } from '@/components/notifications/list';
import { getPageActor } from '@/lib/auth/page-actor';
import { listCourses } from '@/modules/catalogue';
import { listMyEnrolments, type EnrolmentSummary } from '@/modules/enrolment';

export const metadata = { title: 'Dashboard' };

/** Dashboard (SN-UIS-001 s5.1, SN-FS-SM-F01). All figures come from the server projection. */
export const dynamic = 'force-dynamic';

function read<T>(label: string, run: () => Promise<T>): Promise<T> {
  return run().catch((error: unknown) => {
    console.error(`[dashboard] ${label} read failed:`, error instanceof Error ? error.message : 'unknown error');
    throw error;
  });
}

function heroHref(enrolment: EnrolmentSummary): string {
  return enrolment.nextLesson
    ? `/learn/${enrolment.courseId}/${enrolment.nextLesson.id}`
    : `/learn/${enrolment.courseId}`;
}

export default async function DashboardPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/dashboard');

  const [{ result }, recent] = await Promise.all([
    read('enrolments', () => listMyEnrolments(actor.id, { limit: '50' })),
    read('recommendations', () => listCourses({ price: 'free', limit: '4', sort: 'newest' })),
  ]);

  const enrolments = result.items.filter((item) => item.status !== 'cancelled');
  const inProgress = enrolments.filter((item) => item.status === 'active');
  const current = inProgress[0] ?? enrolments[0] ?? null;
  const enrolledIds = new Set(enrolments.map((item) => item.courseId));
  const recommendations = recent.result.items.filter((course) => !enrolledIds.has(course.id));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">Hi, {actor.displayName || 'learner'}</h1>
        <div className="flex flex-wrap gap-2">
          <Link className="btn-ghost !py-2" href="/dashboard/purchases">
            Purchases
          </Link>
          <Link className="btn-ghost !py-2" href="/profile">
            Profile and settings
          </Link>
        </div>
      </div>

      {!actor.emailVerified && (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-center gap-3 rounded-card border border-ember-from/40 bg-surface-raised px-4 py-3 text-sm text-ink-secondary"
        >
          <span>
            Verify your email to enrol in courses and open lessons. Until then, protected actions are
            unavailable.
          </span>
          <ResendVerification email={actor.email} />
        </div>
      )}

      {current ? (
        <section className="mt-8 rounded-card border border-surface-line bg-surface-raised p-6">
          <p className="text-xs uppercase tracking-wide text-ink-muted">
            {current.status === 'completed' ? 'Completed' : 'Continue learning'}
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">{current.title}</h2>
          <div className="mt-4 max-w-md">
            <ProgressBar
              completedLessons={current.progress.completedLessons}
              totalLessons={current.progress.totalLessons}
              percent={current.progress.percent}
            />
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link className="btn-primary !py-2.5" href={heroHref(current)}>
              {current.status === 'completed' ? 'Review course' : 'Resume lesson'}
            </Link>
            <Link className="btn-ghost !py-2.5" href={`/courses/${current.slug}`}>
              Course details
            </Link>
          </div>
        </section>
      ) : (
        <section className="mt-8 rounded-card border border-surface-line bg-surface-raised p-10 text-center">
          <p className="text-lg font-semibold">You have not enrolled in a course yet</p>
          <p className="mt-2 text-sm text-ink-secondary">
            Free courses let you start learning immediately and track your progress.
          </p>
          <Link className="btn-primary mt-5" href="/courses?price=free">
            Browse free courses
          </Link>
        </section>
      )}

      {enrolments.length > 0 && (
        <section id="my-courses" className="mt-12 scroll-mt-24">
          <h2 className="text-2xl font-semibold tracking-tight">My courses</h2>
          <ul className="mt-5 grid gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3">
            {enrolments.map((enrolment) => (
              <li
                key={enrolment.courseId}
                className="rounded-card border border-surface-line bg-surface-raised p-5"
              >
                <Link
                  href={`/courses/${enrolment.slug}`}
                  className="text-base font-semibold hover:text-ember-from"
                >
                  {enrolment.title}
                </Link>
                <div className="mt-4">
                  <ProgressBar
                    completedLessons={enrolment.progress.completedLessons}
                    totalLessons={enrolment.progress.totalLessons}
                    percent={enrolment.progress.percent}
                  />
                </div>
                <Link className="btn-ghost mt-4 !py-2" href={heroHref(enrolment)}>
                  {enrolment.progress.percent === 0 ? 'Start course' : 'Continue'}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <NotificationList />

      {recommendations.length > 0 && (
        <section className="mt-12">
          <h2 className="text-2xl font-semibold tracking-tight">Recommended free courses</h2>
          <div className="mt-5 grid gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {recommendations.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
