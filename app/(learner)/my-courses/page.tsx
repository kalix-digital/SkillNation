import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { HubTabs, LEARNING_TABS } from '@/components/learner/hub-tabs';
import { MyCoursesList, type MyCourseItem } from '@/components/learner/my-courses-list';
import { getPageActor } from '@/lib/auth/page-actor';
import { courseImage } from '@/lib/catalogue/course-image';
import { listMyEnrolments } from '@/modules/enrolment';

export const metadata = { title: 'My Courses' };

/**
 * My Courses (Product Owner's sample `Mycourse_page.png`, 16 December 2026; SN-UIS-001 s5.3,
 * SN-FS-SM-F01). The page follows the sample in order: the dark "Keep Learning" banner with the
 * Browse More Courses button, the section heading with the orange cap mark, the search and
 * filter row, the status tabs, then two columns of course cards with the catalogue photo on
 * top, a status pill, lessons and length, a progress bar, the enrolled date and the action
 * button. Every card value is a stored enrolment figure.
 *
 * Two sample parts are not drawn, because nothing real stands behind them: the Wishlist tab
 * (there is no wishlist store, so a fourth tab would only ever be empty or fake) and the
 * "Earn Your Certificate" banner at the foot (the platform has no certificate issuer before
 * P12-3, DEFERRED-R4). A completed card therefore ends in "Review Course", never in a
 * certificate button that opens nothing. The banner art reuses the books picture already in
 * `public/images/`; the sample's drawn cap on books is the same subject.
 */
export const dynamic = 'force-dynamic';

export default async function MyCoursesPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/my-courses');

  const { result } = await listMyEnrolments(actor.id, { limit: '50' });
  const enrolments = result.items.filter((item) => item.status !== 'cancelled');
  const items: MyCourseItem[] = enrolments.map((enrolment) => {
    const image = courseImage(enrolment);
    return {
      courseId: enrolment.courseId,
      slug: enrolment.slug,
      title: enrolment.title,
      status: enrolment.status === 'completed' ? 'completed' : 'active',
      percent: enrolment.progress.percent,
      completedLessons: enrolment.progress.completedLessons,
      totalLessons: enrolment.progress.totalLessons,
      durationMinutes: enrolment.durationMinutes,
      enrolledAt: enrolment.enrolledAt,
      completedAt: enrolment.completedAt,
      imageSrc: image.src,
      imageRemote: image.remote,
      href: enrolment.nextLesson
        ? `/learn/${enrolment.courseId}/${enrolment.nextLesson.id}`
        : `/learn/${enrolment.courseId}`,
      courseHref: `/courses/${enrolment.slug}`,
    };
  });

  const firstName = (actor.displayName || '').trim().split(/\s+/).filter(Boolean)[0] ?? 'learner';

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      <HubTabs label="My learning" tabs={LEARNING_TABS} />
      <section
        aria-label="Keep learning"
        className="relative overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_52%,#2E1A5E_100%)]"
      >
        <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[46%] sm:block">
          <Image
            src="/images/dashboard-courses-art.jpg"
            alt=""
            fill
            priority
            sizes="(min-width: 640px) 46vw, 92vw"
            className="object-cover object-right opacity-90 [mask-image:linear-gradient(to_left,black_45%,transparent_100%)]"
          />
        </div>
        <div className="relative z-10 p-6 sm:max-w-[62%] sm:p-8">
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Keep Learning, <span className="text-[#FBBF24]">{firstName}!</span>
          </h1>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-white/80">
            You&apos;re on your way to achieving greatness. Continue learning and unlock new
            opportunities.
          </p>
          <Link
            href="/courses"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F97316_100%)] px-5 py-3 text-sm font-bold text-[#241500] shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-0.5"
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
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(140deg,#FB923C_0%,#EA580C_100%)] text-white"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M2.5 8.5 12 4l9.5 4.5L12 13 2.5 8.5Zm2.5 3v4.2c0 .6 1.1 1.2 2.6 1.6M21.5 8.5v5"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M18 14.5V18l-1.5 1.5L18 21l1.5-1.5L18 18v-3.5"
              />
            </svg>
          </span>
          <span className="min-w-0">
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
