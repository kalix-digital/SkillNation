import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { MyCoursesList, type MyCourseItem } from '@/components/learner/my-courses-list';
import { getPageActor } from '@/lib/auth/page-actor';
import { listMyEnrolments } from '@/modules/enrolment';

export const metadata = { title: 'My Courses' };

/**
 * My Courses (Product Owner's mock, 14 December 2026; SN-UIS-001 s5.3, SN-FS-SM-F01). The list is
 * the learner's own enrolments: no other account's courses, no invented count. The mock's Wishlist
 * tab and its certificate banner are not drawn, because the platform has no wishlist store and no
 * certificate issuer; a tab or button that opens nothing would be a false control.
 */
export const dynamic = 'force-dynamic';

export default async function MyCoursesPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/my-courses');

  const { result } = await listMyEnrolments(actor.id, { limit: '50' });
  const enrolments = result.items.filter((item) => item.status !== 'cancelled');
  const items: MyCourseItem[] = enrolments.map((enrolment) => ({
    courseId: enrolment.courseId,
    slug: enrolment.slug,
    title: enrolment.title,
    status: enrolment.status === 'completed' ? 'completed' : 'active',
    percent: enrolment.progress.percent,
    completedLessons: enrolment.progress.completedLessons,
    totalLessons: enrolment.progress.totalLessons,
    durationMinutes: enrolment.durationMinutes,
    enrolledAt: enrolment.enrolledAt,
    href: enrolment.nextLesson
      ? `/learn/${enrolment.courseId}/${enrolment.nextLesson.id}`
      : `/learn/${enrolment.courseId}`,
    courseHref: `/courses/${enrolment.slug}`,
  }));

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#3B0764_0%,#5B21B6_50%,#7C3AED_100%)]">
        <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-64 opacity-90 sm:block">
          <Image
            src="/images/dashboard-courses-art.jpg"
            alt=""
            fill
            priority
            sizes="(min-width: 640px) 256px, 208px"
            className="object-cover [mask-image:linear-gradient(to_right,black_55%,transparent_100%)]"
          />
        </div>
        <div className="relative z-10 p-6 sm:py-7 sm:pr-48">
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Keep Learning, <span className="text-[#FBBF24]">{actor.displayName || 'learner'}</span>!
          </h1>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-white/80 sm:pl-4">
            You&apos;re on your way to achieving greatness. Continue learning and unlock new opportunities.
          </p>
        </div>
        <div className="relative z-10 px-6 pb-6 sm:absolute sm:inset-y-0 sm:right-6 sm:flex sm:items-center sm:p-0">
          <Link
            href="/courses"
            className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-0.5"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="currentColor">
              <path d="M8 5.5v13l11-6.5-11-6.5Z" />
            </svg>
            Browse More Courses
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      <section className="mt-8">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(140deg,#A855F7_0%,#6D28D9_100%)] text-white"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.5 8.5 12 4l9.5 4.5L12 13 2.5 8.5Zm2.5 3v4.2c0 .6 1.1 1.2 2.6 1.6M21.5 8.5v5" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M18 14.5V18l-1.5 1.5L18 21l1.5-1.5L18 18v-3.5" />
            </svg>
          </span>
          <span>
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">My Courses</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Access and manage all the courses you are enrolled in.
            </p>
          </span>
        </div>

        <div className="mt-6">
          <MyCoursesList items={items} />
        </div>
      </section>
    </div>
  );
}
