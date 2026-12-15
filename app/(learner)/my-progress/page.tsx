import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LearningActivityChart } from '@/components/learner/learning-activity-chart';
import { OverallProgressRing } from '@/components/learning/overall-progress-ring';
import { getPageActor } from '@/lib/auth/page-actor';
import { courseImage } from '@/lib/catalogue/course-image';
import { formatLearningTime } from '@/lib/money';
import { getDailyActivity, listMyEnrolments } from '@/modules/enrolment';

export const metadata = { title: 'My Progress' };

/**
 * My Progress (Product Owner's sample `My_learning_progress_page.png`, 16 December 2026).
 * The page follows the sample in order: the purple banner with the Keep Learning button, the
 * four counters, Overall Progress beside Learning Activity, then My Courses Progress. Every
 * figure comes from the learner's own enrolments and saved lesson progress.
 *
 * Four sample parts are not drawn as fake controls, because nothing real stands behind them:
 * the Certificates Earned counter and the View Certificate buttons (no certificate issuer before
 * P12-3, DEFERRED-R4), the "+1 this month" growth lines (no monthly snapshot exists to compare
 * against), and the 7D/30D/90D/1Y chart is kept but plots real lessons finished per day from a
 * new daily read. The fourth counter therefore shows Courses Completed a second time, with the
 * completed count leading to My Courses, rather than inventing certificates.
 */
export const dynamic = 'force-dynamic';

function heroHref(status: string, percent: number, nextLessonId: string | null, courseId: string): string {
  if (nextLessonId) return `/learn/${courseId}/${nextLessonId}`;
  return `/learn/${courseId}`;
}

function barColor(status: string, percent: number): string {
  if (status === 'completed' || percent >= 100) return '#34D399';
  if (percent >= 50) return '#A855F7';
  if (percent > 0) return '#F97316';
  return '#4B5563';
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function StatCard({
  label,
  value,
  tone,
  icon,
  foot,
}: {
  label: string;
  value: string;
  tone: string;
  icon: React.ReactNode;
  foot: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-surface-raised/80 p-4">
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white ${tone}`}>{icon}</span>
      <span className="min-w-0">
        <span className="block truncate text-xs text-ink-secondary">{label}</span>
        <span className="block text-2xl font-extrabold tracking-tight">{value}</span>
        <span className="mt-0.5 block text-[11px]">{foot}</span>
      </span>
    </div>
  );
}

export default async function MyProgressPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/my-progress');

  const [{ result }, dailyActivity] = await Promise.all([
    listMyEnrolments(actor.id, { limit: '50' }),
    getDailyActivity(actor.id, 365),
  ]);

  const enrolments = result.items.filter((item) => item.status !== 'cancelled');
  const completedCourses = enrolments.filter((item) => item.status === 'completed').length;
  const lessonsDone = enrolments.reduce((sum, item) => sum + item.progress.completedLessons, 0);
  const lessonsTotal = enrolments.reduce((sum, item) => sum + item.progress.totalLessons, 0);
  const overallPercent = lessonsTotal > 0 ? Math.floor((lessonsDone / lessonsTotal) * 100) : 0;
  const learnedSeconds = enrolments.reduce((sum, item) => sum + item.learnedSeconds, 0);
  const current = enrolments.find((item) => item.status === 'active' && item.progress.percent > 0) ?? enrolments[0] ?? null;

  const courseRows = enrolments.slice(0, 3).map((enrolment) => ({
    ...enrolment,
    image: courseImage(enrolment),
    href: heroHref(enrolment.status, enrolment.progress.percent, enrolment.nextLesson?.id ?? null, enrolment.courseId),
    courseHref: `/courses/${enrolment.slug}`,
  }));

  const trophy = (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 21h8m-4-4v4m-5-17h10v5a5 5 0 0 1-10 0V4Zm10 1h3a1 1 0 0 1 1 1 4 4 0 0 1-4 4M7 5H4a1 1 0 0 0-1 1 4 4 0 0 0 4 4" />
    </svg>
  );
  const book = (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13Z" />
      <path strokeLinecap="round" d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" />
    </svg>
  );
  const check = (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7" />
    </svg>
  );
  const clock = (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="12" r="8" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4.5l3 1.8" />
    </svg>
  );

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      <section
        aria-label="My learning progress"
        className="relative overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_52%,#2E1A5E_100%)]"
      >
        <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[44%] sm:block">
          <Image
            src="/images/join-books.png"
            alt=""
            fill
            priority
            sizes="(min-width: 640px) 44vw, 92vw"
            className="object-contain object-right opacity-90 [mask-image:linear-gradient(to_right,transparent_0%,black_35%)]"
          />
        </div>
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-5 p-6 sm:p-8">
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              My <span className="text-white">Learning</span> <span className="text-[#FF8A1E]">Progress</span>
            </h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-white/80">
              Track your learning journey and achieve your goals.
            </p>
          </div>
          <Link
            href={current ? current.nextLesson ? `/learn/${current.courseId}/${current.nextLesson.id}` : `/learn/${current.courseId}` : '/courses'}
            className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#A855F7_0%,#6D28D9_100%)] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-0.5"
          >
            Keep Learning
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      <div className="mt-6 grid gap-4 min-[520px]:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Enrolled Courses"
          value={String(enrolments.length)}
          tone="bg-[linear-gradient(140deg,#A855F7_0%,#6D28D9_100%)]"
          icon={book}
          foot={<span className="text-ink-muted">{lessonsTotal} lessons in total</span>}
        />
        <StatCard
          label="Completed Courses"
          value={String(completedCourses)}
          tone="bg-[linear-gradient(140deg,#34D399_0%,#0E9F5B_100%)]"
          icon={check}
          foot={<span className="text-ink-muted">{lessonsDone} of {lessonsTotal} lessons done</span>}
        />
        <StatCard
          label="Total Learning Time"
          value={formatLearningTime(learnedSeconds)}
          tone="bg-[linear-gradient(140deg,#FB923C_0%,#EA580C_100%)]"
          icon={clock}
          foot={<span className="text-ink-muted">From your saved lesson positions</span>}
        />
        <StatCard
          label="Courses Completed"
          value={String(completedCourses)}
          tone="bg-[linear-gradient(140deg,#FBBF24_0%,#F59E0B_100%)]"
          icon={trophy}
          foot={
            <Link href="/my-courses?tab=completed" className="font-semibold text-violet-accent hover:underline">
              View All →
            </Link>
          }
        />
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        <section className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5 sm:p-6" aria-label="Overall progress">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 text-violet-accent" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" d="M5 20V10m7 10V4m7 16v-7" />
            </svg>
            Overall Progress
          </h2>
          {enrolments.length === 0 ? (
            <p className="mt-5 text-sm text-ink-secondary">
              Enrol in a free course and your progress appears here.
            </p>
          ) : (
            <div className="mt-5 flex flex-wrap items-center gap-6">
              <OverallProgressRing percent={overallPercent} />
              <div className="min-w-0 flex-1">
                <span aria-hidden="true" className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-violet-accent/20 text-[#FBBF24]">
                  {trophy}
                </span>
                <h3 className="mt-3 text-lg font-extrabold tracking-tight">
                  {overallPercent >= 100 ? 'All goals reached!' : overallPercent > 0 ? 'Great Progress!' : 'Your journey starts here'}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  {overallPercent >= 100
                    ? `You have completed 100% of your lessons across ${enrolments.length} ${enrolments.length === 1 ? 'course' : 'courses'}.`
                    : overallPercent > 0
                      ? `You've completed ${overallPercent}% of your learning goals. Keep going to reach 100%!`
                      : 'Start a lesson and your overall progress grows here.'}
                </p>
                <p className="mt-2 text-[11px] text-ink-muted">
                  {lessonsDone} of {lessonsTotal} lessons · {completedCourses} of {enrolments.length} courses completed
                </p>
                {current && (
                  <Link
                    href={current.nextLesson ? `/learn/${current.courseId}/${current.nextLesson.id}` : `/learn/${current.courseId}`}
                    className="mt-5 inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F97316_100%)] px-5 py-2.5 text-xs font-bold text-[#241500] transition-opacity hover:opacity-90"
                  >
                    Continue Learning
                    <span aria-hidden="true">→</span>
                  </Link>
                )}
              </div>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5 sm:p-6" aria-label="Learning activity">
          <LearningActivityChart points={dailyActivity} />
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/80 p-5 sm:p-6" aria-label="My courses progress">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 text-violet-accent" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13Z" />
              <path strokeLinecap="round" d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" />
            </svg>
            My Courses Progress
          </h2>
          <Link
            href="/my-courses"
            className="rounded-full border border-ember-from/60 px-4 py-2 text-xs font-semibold text-ember-from transition-colors hover:bg-ember-from/10"
          >
            View All Courses →
          </Link>
        </div>

        {courseRows.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-surface-line p-8 text-center">
            <p className="text-sm font-semibold">No courses yet</p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-ink-secondary">
              Enrol in a course and its progress appears here.
            </p>
            <Link className="btn-primary mt-5" href="/courses?price=free">
              Browse free courses
            </Link>
          </div>
        ) : (
          <ul className="mt-5 divide-y divide-white/5">
            {courseRows.map((row) => {
              const percent = row.progress.percent;
              const done = row.status === 'completed' || percent >= 100;
              return (
                <li key={row.courseId} className="flex flex-wrap items-center gap-4 py-4 first:pt-0 last:pb-0 sm:flex-nowrap">
                  <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl">
                    <Image
                      src={row.image.src}
                      alt=""
                      fill
                      sizes="96px"
                      className="object-cover"
                      unoptimized={row.image.remote}
                    />
                  </div>
                  <div className="min-w-0 flex-1 basis-[220px]">
                    <h3 className="truncate text-sm font-bold">
                      <Link href={row.courseHref} className="hover:underline">
                        {row.title}
                      </Link>
                    </h3>
                    {row.instructorName && (
                      <p className="mt-1 flex items-center gap-1.5 text-[11px] text-ink-secondary">
                        <span aria-hidden="true" className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-violet-accent/25 text-[8px] font-bold text-white">
                          {initials(row.instructorName)}
                        </span>
                        {row.instructorName}
                        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3 w-3 text-[#38BDF8]" fill="currentColor">
                          <path d="M12 2.5 14.3 4l2.7-.3 1 2.6 2.5 1.2-1 2.6 1 2.6-2.5 1.2-1 2.6-2.7-.3L12 17.7 9.7 16.2 7 16.5l-1-2.6L3.5 12.7l1-2.6-1-2.6L6 6.3l1-2.6L9.7 4 12 2.5Z" />
                          <path d="m9.2 12.2 2 2 3.6-3.8" stroke="#0B0B14" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </p>
                    )}
                    <div className="mt-2 flex items-center gap-3">
                      <div
                        className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-line"
                        role="progressbar"
                        aria-valuenow={percent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${row.title} progress`}
                      >
                        <div className="h-full rounded-full" style={{ width: `${percent}%`, background: barColor(row.status, percent) }} />
                      </div>
                      <span className="w-9 shrink-0 text-xs font-semibold">{percent}%</span>
                    </div>
                    <p className="mt-1 text-[11px] text-ink-muted">
                      {row.progress.completedLessons} of {row.progress.totalLessons} lessons
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {done ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#34D399] px-3.5 py-2 text-[11px] font-bold text-[#06281C]">
                        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4">
                          <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7" />
                        </svg>
                        Completed
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-[#38BDF8] px-3.5 py-2 text-[11px] font-bold text-[#04222E]">
                        In Progress
                      </span>
                    )}
                    <Link
                      href={row.href}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[linear-gradient(120deg,#A855F7_0%,#6D28D9_100%)] px-4 py-2 text-[11px] font-bold text-white transition-opacity hover:opacity-90"
                    >
                      {done ? 'Review' : 'Continue'}
                      <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
