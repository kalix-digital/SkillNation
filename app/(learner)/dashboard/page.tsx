import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ResendVerification } from '@/components/auth/resend-verification';
import { DashboardHero } from '@/components/learner/dashboard-hero';
import { ProgressDonut } from '@/components/learning/progress-donut';
import { ProgressRing } from '@/components/learning/progress-ring';
import { getPageActor } from '@/lib/auth/page-actor';
import { courseImage } from '@/lib/catalogue/course-image';
import { formatDuration, formatLearningTime } from '@/lib/money';
import { listMyBookmarks } from '@/modules/bookmarks';
import { listMyEnrolments, type EnrolmentSummary } from '@/modules/enrolment';
import { getMyStudentId } from '@/modules/private-courses';

export const metadata = { title: 'Dashboard' };

/**
 * Learner dashboard (SN-UIS-001 s5.1, SN-FS-SM-F01), drawn to the sample the Product Owner uploaded
 * on 15 December 2026. Every figure is a server projection of the enrolments: counters, rings,
 * donut and activity all come from the same read, so they cannot disagree.
 *
 * The sample's second counter is "Certificates Earned". The platform has no certificate issuer
 * (P12-3 is DEFERRED-R4), so that card would count nothing that exists; the card shows the learner's
 * total learning time instead, from the saved lesson positions. "My Bookmarks" lists the learner's
 * saved courses, instructors and articles from `identity.bookmarks` (P8-48), newest first, with an
 * empty panel and a Browse link when nothing is saved. The recommended courses and the
 * notifications list that P8-29 added below are not in this sample, so they leave the page;
 * notices still reach the learner through the bell and its panel.
 * The layout is checked at computer, pad and phone widths (P8-33): the summary cards fold under
 * the hero below the wide breakpoint, the progress ring sits inside the card header instead of
 * crossing the body, and the three middle panels stack one per row on a pad.
 */
export const dynamic = 'force-dynamic';

function heroHref(enrolment: EnrolmentSummary): string {
  return enrolment.nextLesson
    ? `/learn/${enrolment.courseId}/${enrolment.nextLesson.id}`
    : `/learn/${enrolment.courseId}`;
}

function actionLabel(enrolment: EnrolmentSummary): string {
  if (enrolment.status === 'completed') return 'Review Course';
  return enrolment.progress.percent === 0 ? 'Start Course' : 'Continue Learning';
}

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
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white ${tone}`}>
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

  const [{ result }, bookmarks, studentId] = await Promise.all([
    listMyEnrolments(actor.id, { limit: '50' }),
    listMyBookmarks(actor.id),
    getMyStudentId(actor.id).catch(() => null),
  ]);

  const enrolments = result.items.filter((item) => item.status !== 'cancelled');
  const inProgress = enrolments.filter((item) => item.status === 'active');
  const current = inProgress[0] ?? enrolments[0] ?? null;

  const lessonsDone = enrolments.reduce((sum, item) => sum + item.progress.completedLessons, 0);
  const lessonsTotal = enrolments.reduce((sum, item) => sum + item.progress.totalLessons, 0);
  const overallPercent = lessonsTotal > 0 ? Math.floor((lessonsDone / lessonsTotal) * 100) : 0;
  const completedCourses = enrolments.filter((item) => item.status === 'completed').length;
  const notStarted = enrolments.filter((item) => item.progress.percent === 0 && item.status === 'active').length;
  const started = inProgress.length - notStarted;
  const learnedSeconds = enrolments.reduce((sum, item) => sum + item.learnedSeconds, 0);
  const activity = enrolments
    .slice()
    .sort((a, b) => (b.lastActivityAt ?? b.enrolledAt).localeCompare(a.lastActivityAt ?? a.enrolledAt))
    .slice(0, 3);
  const firstName = (actor.displayName || '').trim().split(/\s+/).filter(Boolean)[0] ?? '';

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

      {(actor.instructorStatus === 'approved' ||
        actor.roles.includes('admin') ||
        actor.roles.includes('super_admin')) && (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-card border border-white/10 bg-surface-raised px-4 py-3 text-sm text-ink-secondary">
          <span className="font-semibold text-ink-primary">You are also a {actor.instructorStatus === 'approved' ? 'instructor' : 'administrator'}.</span>
          {actor.instructorStatus === 'approved' && (
            <Link href="/instructor" className="text-ember-from hover:underline">
              Open Instructor portal →
            </Link>
          )}
          {(actor.roles.includes('admin') || actor.roles.includes('super_admin')) && (
            <Link href="/admin" className="text-ember-from hover:underline">
              Open Admin console →
            </Link>
          )}
        </div>
      )}

      {actor.instructorStatus !== 'approved' && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-card border border-white/10 bg-surface-raised px-4 py-3 text-sm text-ink-secondary">
          <span>Want to share your skills and earn? Apply to teach on SkillNation.</span>
          <Link href="/instructor" className="text-ember-from hover:underline">
            Apply to teach →
          </Link>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_264px]">
        <DashboardHero
          displayName={actor.displayName}
          firstName={firstName}
          courseTitle={current?.title ?? null}
          href={current ? heroHref(current) : '/courses?price=free'}
          percent={current?.progress.percent ?? 0}
          completedLessons={current?.progress.completedLessons ?? 0}
          totalLessons={current?.progress.totalLessons ?? 0}
          studentId={studentId}
        />

        <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-1">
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
            label="Total Learning Time"
            value={formatLearningTime(learnedSeconds)}
            tone="bg-[linear-gradient(140deg,#FB923C_0%,#EA580C_100%)]"
            icon={
              <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="12" cy="12" r="8" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4.5l3 1.8" />
              </svg>
            }
          />
          <StatCard
            label="Courses Completed"
            value={String(completedCourses)}
            tone="bg-[linear-gradient(140deg,#34D399_0%,#0E9F5B_100%)]"
            icon={
              <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7" />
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
            {enrolments.slice(0, 4).map((enrolment) => {
              const tone = enrolment.status === 'completed' ? 'complete' : enrolment.progress.percent > 0 ? 'active' : 'idle';
              const badge =
                enrolment.status === 'completed'
                  ? { text: 'Completed', className: 'bg-[#34D399] text-[#06281C]' }
                  : enrolment.progress.percent > 0
                    ? { text: 'In Progress', className: 'bg-[#38C6F4] text-[#04222E]' }
                    : { text: 'Not Started', className: 'bg-[#4B5563] text-white' };
              const { src, remote } = courseImage(enrolment);
              return (
                <li
                  key={enrolment.courseId}
                  className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface-raised/80"
                >
                  <div className="relative h-36 overflow-hidden">
                    <Image
                      src={src}
                      alt=""
                      fill
                      sizes="(min-width: 1280px) 22rem, (min-width: 520px) 45vw, 92vw"
                      className="object-cover"
                      unoptimized={remote}
                    />
                    <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold ${badge.className}`}>
                      {badge.text}
                    </span>
                    <span className="absolute bottom-2 right-3">
                      <ProgressRing percent={enrolment.progress.percent} tone={tone} />
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-4">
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
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4.5l3 1.8" />
                          </svg>
                          {formatDuration(enrolment.durationMinutes)}
                        </span>
                      )}
                    </p>
                    <Link
                      href={heroHref(enrolment)}
                      className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(120deg,#8B5CF6_0%,#6D28D9_100%)] px-4 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90"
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

      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <section className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5">
          <h2 className="text-base font-bold">My Learning Progress</h2>
          {enrolments.length === 0 ? (
            <p className="mt-4 text-sm text-ink-secondary">Your progress appears here after your first enrolment.</p>
          ) : (
            <>
              <p className="mt-1 text-[11px] text-ink-muted">Overall Progress</p>
              <div className="mt-3 flex items-start gap-5">
                <div className="min-w-0 flex-1">
                  <p className="text-4xl font-extrabold tracking-tight">
                    {overallPercent}
                    <span className="text-xl text-ink-secondary">%</span>
                  </p>
                  <div
                    className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-surface-line"
                    role="progressbar"
                    aria-valuenow={overallPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Lessons completed"
                  >
                    <div
                      className="h-full rounded-full bg-[linear-gradient(90deg,#A855F7_0%,#6D28D9_100%)]"
                      style={{ width: `${overallPercent}%` }}
                    />
                  </div>
                  <p className="mt-3 text-[11px] text-ink-muted">
                    {lessonsDone} of {lessonsTotal} lessons across {enrolments.length}{' '}
                    {enrolments.length === 1 ? 'course' : 'courses'}.
                  </p>
                </div>
                <ProgressDonut
                  completed={completedCourses}
                  inProgress={started}
                  notStarted={notStarted}
                  percent={overallPercent}
                  size={104}
                  showPercent={false}
                />
              </div>
              <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px]">
                {[
                  { label: 'Completed', value: completedCourses, color: '#34D399' },
                  { label: 'In Progress', value: started, color: '#38C6F4' },
                  { label: 'Not Started', value: notStarted, color: '#6B7280' },
                ].map((item) => (
                  <li key={item.label} className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: item.color }} />
                    <span className="text-ink-secondary">{item.label}</span>
                    <span className="font-semibold text-ink-primary">{item.value}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold">My Bookmarks</h2>
            <Link href="/my-bookmarks" className="text-[11px] text-ink-secondary hover:text-ink-primary">
              View All →
            </Link>
          </div>
          {bookmarks.length === 0 ? (
            <div className="mt-6 flex flex-col items-center gap-2 text-center">
              <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-white/5 text-ink-muted">
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6.5 4h11a1 1 0 0 1 1 1v15l-6.5-4-6.5 4V5a1 1 0 0 1 1-1Z" />
                </svg>
              </span>
              <p className="text-sm font-semibold">No bookmarks yet</p>
              <p className="max-w-[240px] text-xs leading-relaxed text-ink-secondary">
                Save a course, an instructor or an article and it appears here.
              </p>
              <Link href="/courses" className="mt-1 text-[11px] font-semibold text-violet-accent hover:underline">
                Browse Courses →
              </Link>
            </div>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {bookmarks.slice(0, 4).map((bookmark) => {
                const href =
                  bookmark.kind === 'course'
                    ? `/courses/${bookmark.courseSlug}`
                    : bookmark.kind === 'instructor'
                      ? `/instructors/${bookmark.targetId}`
                      : `/blog/${bookmark.targetId}`;
                const kindLabel =
                  bookmark.kind === 'course' ? 'Course' : bookmark.kind === 'instructor' ? 'Instructor' : 'Article';
                return (
                  <li key={bookmark.id}>
                    <Link
                      href={href}
                      className="flex items-center gap-3 rounded-xl border border-white/10 bg-surface-overlay/40 p-2.5 transition-colors hover:border-white/25"
                    >
                      <span
                        aria-hidden="true"
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-accent/20 text-violet-accent"
                      >
                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6.5 4h11a1 1 0 0 1 1 1v15l-6.5-4-6.5 4V5a1 1 0 0 1 1-1Z" />
                        </svg>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-ink-primary">{bookmark.title}</span>
                        <span className="block text-[10px] uppercase tracking-wide text-ink-muted">{kindLabel}</span>
                      </span>
                      <span aria-hidden="true" className="text-ink-muted">
                        →
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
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
                const color =
                  enrolment.status === 'completed' ? '#34D399' : enrolment.progress.percent > 0 ? '#38C6F4' : '#A78BFA';
                return (
                  <li key={enrolment.courseId} className="flex gap-3">
                    <span aria-hidden="true" className="mt-1.5 flex flex-col items-center">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
                      <span className="mt-1 h-full w-px flex-1 bg-surface-line" />
                    </span>
                    <span className="min-w-0 pb-1">
                    <span className="block text-xs text-ink-secondary">
                        {what}{' '}
                        <Link href={`/courses/${enrolment.slug}`} className="break-words font-semibold text-ink-primary hover:underline">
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

      <section className="relative mt-8 overflow-hidden rounded-3xl border border-violet-accent/30 bg-[linear-gradient(115deg,#5B21B6_0%,#2A1A5E_55%,#0D0F1D_100%)] p-6 sm:p-8" aria-label="SkillNation Premium">
        <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[42%] sm:block">
          <Image
            src="/images/join-books.png"
            alt=""
            fill
            sizes="40vw"
            className="object-contain object-right opacity-90 [mask-image:linear-gradient(to_right,transparent_0%,black_35%)]"
          />
        </div>
        <div className="relative max-w-xl">
          <span aria-hidden="true" className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-violet-accent/25 text-[#FBBF24]">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="m3 8 4 2.5L12 4l5 6.5L21 8l-1.8 10.5H4.8L3 8Z" />
            </svg>
          </span>
          <h2 className="mt-3 text-xl font-extrabold tracking-tight sm:text-2xl">Achieve More with SkillNation Premium</h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-white/75">
            Get unlimited access to premium courses, no ads, and exclusive resources.
          </p>
          <Link
            href="/courses"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-0.5"
          >
            Upgrade to Premium
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
