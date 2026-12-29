import Image from 'next/image';
import Link from 'next/link';

/**
 * Dashboard hero (Product Owner's learner dashboard mock, 14 December 2026, redrawn to the sample of 15 December 2026). It greets the learner,
 * names the course that Continue Learning opens, and carries the photo. When nothing is in progress
 * the same card invites a first enrolment, so the hero never sits empty.
 */
export function DashboardHero({
  displayName,
  firstName,
  courseTitle,
  href,
  percent,
  completedLessons,
  totalLessons,
  studentId,
}: {
  displayName: string;
  firstName: string;
  courseTitle: string | null;
  href: string;
  percent: number;
  completedLessons: number;
  totalLessons: number;
  studentId?: string | null;
}) {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_52%,#2E1A5E_100%)]">
      <div className="relative z-10 max-w-xl p-6 sm:p-8">
        <p className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          Welcome back, <span className="text-violet-accent">{firstName || displayName || 'learner'}</span>!
        </p>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-white/80">
          {courseTitle
            ? 'Keep learning, keep growing. Your future is brighter with SkillNation.'
            : 'Your future is brighter with SkillNation. Start a free course today and track every lesson.'}
        </p>
        {courseTitle && (
          <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-white/60">
            Up next: <span className="normal-case text-white/90">{courseTitle}</span>
          </p>
        )}
        <Link
          href={href}
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-0.5"
        >
          {courseTitle ? (
            <>
              <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="currentColor">
                <path d="M8 5.5v13l11-6.5-11-6.5Z" />
              </svg>
              Continue Learning
            </>
          ) : (
            'Browse free courses'
          )}
          <span aria-hidden="true">→</span>
        </Link>
        {courseTitle && totalLessons > 0 && (
          <p className="mt-4 text-xs text-white/70">
            {completedLessons} of {totalLessons} lessons done · {percent}% complete
          </p>
        )}
        {studentId && (
          <p className="mt-3 text-xs text-white/70">
            Student ID:{' '}
            <span className="font-mono font-semibold tracking-wide text-white/95">{studentId}</span>
          </p>
        )}
      </div>

      <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[46%] sm:block">
        <Image
          src="/images/dashboard-hero.jpg"
          alt=""
          fill
          priority
          sizes="(min-width: 1280px) 380px, 40vw"
          className="object-cover object-[60%_20%] [mask-image:linear-gradient(to_right,transparent_0%,black_28%)]"
        />
      </div>
      <p aria-hidden="true" className="pointer-events-none absolute right-5 top-5 z-20 hidden -rotate-3 select-none font-script text-[1.35rem] leading-none text-white/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)] md:block">
        You&apos;re doing great!
      </p>
    </section>
  );
}
