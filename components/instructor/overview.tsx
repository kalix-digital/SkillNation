import Link from 'next/link';
import { formatMoney } from '@/lib/money';
import type { DashboardAnalytics, DashboardCourse } from '@/modules/instructor';
import type { InstructorBalance } from '@/modules/ledger';

/**
 * Instructor overview (SN-UIS-001 §2.3/§7, SN-FS-IM-F09).
 *
 * The figures are the database's own ownership-scoped projections: no component here decides what
 * an instructor may see. The earnings summary is P11-3's, rendered from the same derived balance
 * the earnings page reads (SN-IAD-001 §6 D2/§6 D11), and it stays a link rather than a second
 * source of the figure.
 */
function StatIcon({ name }: { name: 'courses' | 'published' | 'learners' | 'completions' }) {
  const common = {
    viewBox: '0 0 24 24',
    'aria-hidden': true as const,
    className: 'h-6 w-6',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
  };
  if (name === 'published') {
    return (
      <svg {...common}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3 4.5 7v10L12 21l7.5-4V7L12 3Zm0 0v18m7.5-14L12 12 4.5 7" />
      </svg>
    );
  }
  if (name === 'learners') {
    return (
      <svg {...common}>
        <circle cx="9" cy="8.5" r="3" />
        <path strokeLinecap="round" d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.8a3 3 0 0 1 0 5.4M17.5 19a5 5 0 0 0-3-4.6" />
      </svg>
    );
  }
  if (name === 'completions') {
    return (
      <svg {...common} strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v18H6.5A2.5 2.5 0 0 0 4 23Z" />
      <path strokeLinecap="round" d="M4 5.5v15" />
    </svg>
  );
}

function lifecycleBadge(lifecycle: DashboardCourse['lifecycle']): { label: string; className: string } {
  return lifecycle === 'published'
    ? { label: 'Published', className: 'bg-[#34D399]/20 text-[#6EE7B7]' }
    : { label: lifecycle.charAt(0).toUpperCase() + lifecycle.slice(1), className: 'bg-white/10 text-ink-secondary' };
}

export function InstructorOverview({
  displayName,
  analytics,
  courses,
  earnings,
  unavailable,
}: {
  displayName: string;
  analytics: DashboardAnalytics;
  courses: DashboardCourse[];
  /** The caller's derived balance, or null before the first sale (§6 D12). */
  earnings: InstructorBalance | null;
  unavailable: boolean;
}) {
  const stats = [
    {
      label: 'Courses',
      value: analytics.courses,
      icon: 'courses' as const,
      tone: 'bg-[linear-gradient(140deg,#A855F7_0%,#6D28D9_100%)]',
    },
    {
      label: 'Published',
      value: analytics.published,
      icon: 'published' as const,
      tone: 'bg-[linear-gradient(140deg,#38C6F4_0%,#0E7CC4_100%)]',
    },
    {
      label: 'Learners',
      value: analytics.learners,
      icon: 'learners' as const,
      tone: 'bg-[linear-gradient(140deg,#FB923C_0%,#EA580C_100%)]',
    },
    {
      label: 'Completions',
      value: analytics.completions,
      icon: 'completions' as const,
      tone: 'bg-[linear-gradient(140deg,#34D399_0%,#0E9F5B_100%)]',
    },
  ];

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_52%,#2E1A5E_100%)] p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(255,122,24,0.4)_0%,rgba(10,10,15,0)_70%)]"
        />
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-accent">Instructor</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Overview{displayName ? `, ${displayName}` : ''}
            </h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-white/75">
              Track your courses, learners and earnings in one place.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link
                href="/instructor/courses/new"
                className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-0.5"
              >
                New course <span aria-hidden="true">→</span>
              </Link>
              <Link
                href="/instructor/courses"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                Your courses
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                Switch to learning
              </Link>
            </div>
          </div>
        </div>
      </section>

      {unavailable && (
        <p role="alert" className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          Your figures could not be loaded just now. Try again in a moment.
        </p>
      )}

      {/* Figures */}
      <section aria-label="Your figures" className="mt-6 grid gap-4 min-[480px]:grid-cols-2 xl:grid-cols-4">
        {stats.map((tile) => (
          <div
            key={tile.label}
            className="flex items-center gap-4 rounded-2xl border border-white/10 bg-surface-raised/80 p-4"
          >
            <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white ${tile.tone}`}>
              <StatIcon name={tile.icon} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs text-ink-secondary">{tile.label}</span>
              <span className="block text-2xl font-extrabold tracking-tight">{tile.value}</span>
            </span>
          </div>
        ))}
      </section>

      {/* Earnings + progress */}
      <div className="mt-6 grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <section
          aria-label="Earnings"
          className="relative overflow-hidden rounded-2xl border border-white/10 bg-[linear-gradient(160deg,#241238_0%,#12121A_70%)] p-5 sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-ink-muted">Earnings</p>
              <p className="mt-2 text-3xl font-extrabold tracking-tight">
                {earnings ? formatMoney({ amount: earnings.availableMinor, currency: earnings.currency }) : '—'}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                {earnings
                  ? `Available · ${formatMoney({ amount: earnings.pendingMinor, currency: earnings.currency })} pending`
                  : 'Nothing sold yet'}
              </p>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(140deg,#FBBF24_0%,#F97316_100%)] text-[#241500]">
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="3" y="6.5" width="18" height="11" rx="2" />
                <path strokeLinecap="round" d="M3 10h18M16 14h2" />
              </svg>
            </span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/instructor/earnings"
              className="rounded-full border border-white/20 bg-white/5 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/10"
            >
              View earnings
            </Link>
            <Link
              href="/instructor/withdrawals"
              className="rounded-full border border-white/20 bg-white/5 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/10"
            >
              Withdrawals
            </Link>
          </div>
        </section>

        <section
          aria-label="Average learner progress"
          className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-ink-primary">Average learner progress</p>
            <span className="text-2xl font-extrabold tracking-tight text-violet-accent">
              {analytics.averagePercent}%
            </span>
          </div>
          <div
            className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-surface-line"
            role="progressbar"
            aria-label="Average learner progress across your courses"
            aria-valuenow={analytics.averagePercent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-[linear-gradient(90deg,#A855F7_0%,#6D28D9_100%)]"
              style={{ width: `${analytics.averagePercent}%` }}
            />
          </div>
          <p className="mt-3 text-xs leading-relaxed text-ink-secondary">
            Across all your courses, this is how much of the lessons your learners have completed on
            average.
          </p>
        </section>
      </div>

      {/* Courses */}
      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
            <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
            Your courses
          </h2>
          <div className="flex flex-wrap gap-2 text-sm">
            <Link
              href="/instructor/courses"
              className="rounded-full border border-white/10 bg-surface-raised/70 px-4 py-2 text-xs font-semibold text-ink-secondary transition-colors hover:text-ink-primary"
            >
              All courses
            </Link>
            <Link
              href="/instructor/students"
              className="rounded-full border border-white/10 bg-surface-raised/70 px-4 py-2 text-xs font-semibold text-ink-secondary transition-colors hover:text-ink-primary"
            >
              Students
            </Link>
          </div>
        </div>

        {courses.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-white/10 bg-surface-raised/80 p-10 text-center">
            <span
              aria-hidden="true"
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-violet-accent/15 text-violet-accent"
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v18H6.5A2.5 2.5 0 0 0 4 23Z" />
                <path strokeLinecap="round" d="M4 5.5v15" />
              </svg>
            </span>
            <p className="mt-4 text-lg font-bold">No courses yet</p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-ink-secondary">
              Courses you own will appear here with their learners and completions.
            </p>
            <Link
              href="/instructor/courses/new"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-5 py-2.5 text-sm font-bold text-white"
            >
              Create your first course
            </Link>
          </div>
        ) : (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {courses.map((course) => {
              const badge = lifecycleBadge(course.lifecycle);
              return (
                <li
                  key={course.id}
                  className="flex flex-col rounded-2xl border border-white/10 bg-surface-raised/80 p-5 transition-colors hover:border-white/25"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="line-clamp-2 text-sm font-bold leading-snug">
                      <Link href={`/instructor/courses/${course.id}`} className="hover:underline">
                        {course.title}
                      </Link>
                    </h3>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${badge.className}`}>
                      {badge.label}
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
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
