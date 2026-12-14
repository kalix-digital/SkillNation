import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ResendVerification } from '@/components/auth/resend-verification';
import { CourseCard } from '@/components/catalogue/course-card';
import { DashboardHero } from '@/components/learner/dashboard-hero';
import { ProgressDonut } from '@/components/learning/progress-donut';
import { ProgressRing } from '@/components/learning/progress-ring';
import { NotificationList } from '@/components/notifications/list';
import { getPageActor } from '@/lib/auth/page-actor';
import { formatDuration } from '@/lib/money';
import { listCourses } from '@/modules/catalogue';
import { listMyEnrolments, type EnrolmentSummary } from '@/modules/enrolment';

export const metadata = { title: 'Dashboard' };

/**
 * Learner dashboard (SN-UIS-001 s5.1, SN-FS-SM-F01), drawn to the Product Owner's mock of 14
 * December 2026. Every figure is a server projection of the enrolments: counters, rings, donut and
 * activity all come from the same read, so they cannot disagree.
 *
 * The mock also shows certificates, bookmarks, quiz results and a premium upsell. The platform has
 * no certificate issuer, no bookmark store, no quizzes and no premium plan, so those cards are not
 * drawn: they would be controls that save nothing. They return when their features do.
 */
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

function actionLabel(enrolment: EnrolmentSummary): string {
  if (enrolment.status === 'completed') return 'Review Course';
  return enrolment.progress.percent === 0 ? 'Start Course' : 'Continue Learning';
}

/** The mock's card colours, used in turn so neighbouring cards do not look the same. */
const CARD_TONES = [
  'bg-[linear-gradient(150deg,#7C3AED_0%,#4C1D95_100%)]',
  'bg-[linear-gradient(150deg,#0EA5E9_0%,#075985_100%)]',
  'bg-[linear-gradient(150deg,#F59E0B_0%,#B45309_100%)]',
  'bg-[linear-gradient(150deg,#EC4899_0%,#9D174D_100%)]',
];

function ago(iso: string | null): string {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const minutes = Math.max(1, Math.round((Date.now() - then) / 60000));
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} ${days === 1 ? 'day' : 'days'} ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function StatCard({
  label,
  value,
  tone,
  icon,
}: {
  label: string;
  value: string;
  tone: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-surface-raised/80 p-4">
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white ${tone}`}>
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-xs text-ink-secondary">{label}</span>
        <span className="block text-2xl font-extrabold tracking-tight">{value}</span>
      </span>
    </div>
  );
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

  const lessonsDone = enrolments.reduce((sum, item) => sum + item.progress.completedLessons, 0);
  const lessonsTotal = enrolments.reduce((sum, item) => sum + item.progress.totalLessons, 0);
  const overallPercent = lessonsTotal > 0 ? Math.floor((lessonsDone / lessonsTotal) * 100) : 0;
  const completedCourses = enrolments.filter((item) => item.status === 'completed').length;
  const notStarted = enrolments.filter((item) => item.progress.percent === 0 && item.status === 'active').length;
  const started = inProgress.length - notStarted;
  const activity = enrolments
    .slice()
    .sort((a, b) =>
      (b.lastActivityAt ?? b.enrolledAt).localeCompare(a.lastActivityAt ?? a.enrolledAt),
    )
    .slice(0, 4);

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      {!actor.emailVerified && (
        <div
          role="status"
          className="mb-5 flex flex-wrap items-center gap-3 rounded-card border border-ember-from/40 bg-surface-raised px-4 py-3 text-sm text-ink-secondary"
        >
          <span>
            Verify your email to enrol in courses and open lessons. Until then, protected actions are
            unavailable.
          </span>
          <ResendVerification email={actor.email} />
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_264px]">
        <DashboardHero
          displayName={actor.displayName}
          courseTitle={current?.title ?? null}
          href={current ? heroHref(current) : '/courses?price=free'}
          percent={current?.progress.percent ?? 0}
          completedLessons={current?.progress.completedLessons ?? 0}
          totalLessons={current?.progress.totalLessons ?? 0}
        />

        <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
          <StatCard
            label="Enrolled Courses"
            value={String(enrolments.length)}
            tone="bg-[linear-gradient(140deg,#A855F7_0%,#6D28D9_100%)]"
            icon={
              <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path strokeLinecap="round" d="M4.5 9 12 4.5 19.5 9M6 9.5V17m4-7.5V17m4-7.5V17m4-7.5V17M4 19.5h16" />
              </svg>
            }
          />
          <StatCard
            label="Lessons Completed"
            value={String(lessonsDone)}
            tone="bg-[linear-gradient(140deg,#34D399_0%,#0E9F5B_100%)]"
            icon={
              <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7" />
              </svg>
            }
          />
          <StatCard
            label="Courses Completed"
            value={String(completedCourses)}
            tone="bg-[linear-gradient(140deg,#FB923C_0%,#EA580C_100%)]"
            icon={
              <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="12" cy="12" r="8" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4.5l3 1.8" />
              </svg>
            }
          />
        </div>
      </div>

      <section id="my-courses" className="mt-8 scroll-mt-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
            <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
            My Courses
          </h1>
          <Link
            href="/my-courses"
            className="rounded-full border border-ember-from/60 px-4 py-2 text-xs font-semibold text-ember-from transition-colors hover:bg-ember-from/10"
          >
            View All Courses →
          </Link>
        </div>

        {enrolments.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-white/10 bg-surface-raised/80 p-10 text-center">
            <p className="text-lg font-semibold">You have not enrolled in a course yet</p>
            <p className="mt-2 text-sm text-ink-secondary">
              Free courses let you start learning immediately and track your progress.
            </p>
            <Link className="btn-primary mt-5" href="/courses?price=free">
              Browse free courses
            </Link>
          </div>
        ) : (
          <ul className="mt-5 grid gap-4 min-[520px]:grid-cols-2 xl:grid-cols-4">
            {enrolments.map((enrolment, index) => {
              const tone = enrolment.status === 'completed' ? 'complete' : enrolment.progress.percent > 0 ? 'active' : 'idle';
              const badge =
                enrolment.status === 'completed'
                  ? { text: 'Completed', className: 'bg-[#34D399] text-[#06281C]' }
                  : enrolment.progress.percent > 0
                    ? { text: 'In Progress', className: 'bg-[#38C6F4] text-[#04222E]' }
                    : { text: 'Not Started', className: 'bg-[#4B5563] text-white' };
              return (
                <li
                  key={enrolment.courseId}
                  className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface-raised/80"
                >
                  <div className={`relative flex h-36 items-center justify-center ${CARD_TONES[index % CARD_TONES.length]}`}>
                    <span aria-hidden="true" className="text-5xl font-black text-white/25">
                      {enrolment.title.slice(0, 2).toUpperCase()}
                    </span>
                    <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold ${badge.className}`}>
                      {badge.text}
                    </span>
                    <span className="absolute -bottom-6 right-3">
                      <ProgressRing percent={enrolment.progress.percent} tone={tone} />
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-4 pt-5">
                    <h2 className="line-clamp-2 text-sm font-bold leading-snug">
                      <Link href={`/courses/${enrolment.slug}`} className="hover:underline">
                        {enrolment.title}
                      </Link>
                    </h2>
                    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-secondary">
                      <span className="inline-flex items-center gap-1">
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                          <path d="M4.5 9 12 4.5 19.5 9M6 9.5V17m4-7.5V17m4-7.5V17m4-7.5V17M4 19.5h16" />
                        </svg>
                        {enrolment.progress.completedLessons} / {enrolment.progress.totalLessons} Lessons
                      </span>
                      {enrolment.durationMinutes !== null && (
                        <span className="inline-flex items-center gap-1">
                          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                            <circle cx="12" cy="12" r="8" />
                            <path strokeLinecap="round" d="M12 8v4.5l3 1.8" />
                          </svg>
                          {formatDuration(enrolment.durationMinutes)}
                        </span>
                      )}
                    </p>
                    <Link
                      href={heroHref(enrolment)}
                      className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[linear-gradient(120deg,#8B5CF6_0%,#6D28D9_100%)] px-4 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90"
                    >
                      {actionLabel(enrolment)}
                      <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5">
          <h2 className="text-base font-bold">My Learning Progress</h2>
          {enrolments.length === 0 ? (
            <p className="mt-4 text-sm text-ink-secondary">Your progress appears here after your first enrolment.</p>
          ) : (
            <div className="mt-4 flex flex-wrap items-center gap-6">
              <ProgressDonut
                completed={completedCourses}
                inProgress={started}
                notStarted={notStarted}
                percent={overallPercent}
              />
              <ul className="min-w-[140px] flex-1 space-y-2 text-xs">
                {[
                  { label: 'Completed', value: completedCourses, color: '#34D399' },
                  { label: 'In Progress', value: started, color: '#38C6F4' },
                  { label: 'Not Started', value: notStarted, color: '#6B7280' },
                ].map((item) => (
                  <li key={item.label} className="flex items-center gap-2">
                    <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: item.color }} />
                    <span className="text-ink-secondary">{item.label}</span>
                    <span className="ml-auto font-semibold text-ink-primary">{item.value}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {enrolments.length > 0 && (
            <>
              <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-surface-line" role="progressbar" aria-valuenow={overallPercent} aria-valuemin={0} aria-valuemax={100} aria-label="Lessons completed">
                <div className="h-full rounded-full bg-[linear-gradient(90deg,#A855F7_0%,#38BDF8_100%)]" style={{ width: `${overallPercent}%` }} />
              </div>
              <p className="mt-2 text-[11px] text-ink-muted">
                {lessonsDone} of {lessonsTotal} lessons across {enrolments.length}{' '}
                {enrolments.length === 1 ? 'course' : 'courses'}.
              </p>
            </>
          )}
        </section>

        <section className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold">Recent Activity</h2>
            {enrolments.length > 0 && (
              <Link href="/dashboard#my-courses" className="text-[11px] text-ink-secondary hover:text-ink-primary">
                View All →
              </Link>
            )}
          </div>
          {activity.length === 0 ? (
            <p className="mt-4 text-sm text-ink-secondary">Nothing yet. Your lessons and enrolments appear here.</p>
          ) : (
            <ol className="mt-4 space-y-4">
              {activity.map((enrolment) => {
                const what =
                  enrolment.status === 'completed'
                    ? 'You completed'
                    : enrolment.progress.percent > 0
                      ? 'You last studied'
                      : 'You enrolled in';
                const color = enrolment.status === 'completed' ? '#34D399' : enrolment.progress.percent > 0 ? '#38C6F4' : '#A78BFA';
                return (
                  <li key={enrolment.courseId} className="flex gap-3">
                    <span aria-hidden="true" className="mt-1.5 flex flex-col items-center">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
                      <span className="mt-1 h-full w-px flex-1 bg-surface-line" />
                    </span>
                    <span className="min-w-0 pb-1">
                      <span className="block text-xs text-ink-secondary">
                        {what}{' '}
                        <Link href={`/courses/${enrolment.slug}`} className="font-semibold text-ink-primary hover:underline">
                          {enrolment.title}
                        </Link>
                      </span>
                      <span className="mt-1 block text-[11px] text-ink-muted">
                        {ago(enrolment.lastActivityAt ?? enrolment.enrolledAt)}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>

      {recommendations.length > 0 && (
        <section className="mt-8">
          <h2 className="text-2xl font-extrabold tracking-tight">Recommended free courses</h2>
          <div className="mt-5 grid gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {recommendations.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        </section>
      )}

      <NotificationList />
    </div>
  );
}
