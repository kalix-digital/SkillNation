import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ResendVerification } from '@/components/auth/resend-verification';
import { LessonLayout, type LearnCourse } from '@/components/learner/lesson-layout';
import { getPageActor } from '@/lib/auth/page-actor';
import { courseImage } from '@/lib/catalogue/course-image';
import { consumeRateLimit, LESSON_RULE, limitBucket } from '@/lib/rate-limit';
import { getCourseBySlug } from '@/modules/catalogue';
import { getMyEnrolment } from '@/modules/enrolment';
import { getLesson } from '@/modules/learning';

export const metadata = { title: 'Lesson' };

/**
 * Course learning page (SN-UIS-001 s5.2, SN-API-023), drawn to the Product Owner's sample
 * `Course_learning_page.png` (16 December 2026). Lesson bodies are gated by the server, never
 * the client: `getLesson` answers the same payload the page renders, and an unentitled learner
 * sees only a free preview lesson. The banner, tabs, previous/next row and the collapsible
 * course content follow the sample; the rating stars, share icons, Discussion and Notes tabs
 * from the sample are not drawn, because there is no store behind them. The two-column split
 * waits for xl: the learner sidebar is a 64 px rail up to lg and 260 px from lg, so splitting
 * at lg in a 1024 px window would leave the player narrower than the same window one pixel
 * below the breakpoint (RWD-08).
 */
export const dynamic = 'force-dynamic';

export default async function LessonPage({
  params,
}: {
  params: Promise<{ courseId: string; lessonId: string }>;
}) {
  const { courseId, lessonId } = await params;

  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=/learn/${courseId}/${lessonId}`);

  // PRD US-02: an unverified account cannot reach protected learning content. Answer with the
  // verification prompt and a working resend action rather than a bare refusal.
  if (!actor.emailVerified) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <div className="rounded-card border border-surface-line bg-surface-raised p-8 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Verify your email to start learning</h1>
          <p className="mx-auto mt-3 max-w-md text-sm text-ink-secondary">
            We sent a verification link when you created your account. Confirm your email address to
            enrol in courses and open lessons.
          </p>
          <div className="mt-5 flex justify-center">
            <ResendVerification email={actor.email} />
          </div>
          <Link className="mt-4 inline-block text-sm text-ink-muted underline" href="/dashboard">
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  // The rendered page carries the same gated body as the payload API, so it shares the
  // SN-API-001 s5 lesson limit (240 per minute per user) instead of being an unthrottled copy.
  const allowed = await consumeRateLimit(limitBucket('lesson:page', actor.id), LESSON_RULE);
  if (!allowed.allowed) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <div className="rounded-card border border-surface-line bg-surface-raised p-10 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Too many requests</h1>
          <p className="mx-auto mt-3 max-w-md text-sm text-ink-secondary">
            You are opening lessons faster than the platform allows. Try again in about{' '}
            {allowed.retryAfterSeconds} seconds.
          </p>
          <Link className="btn-primary mt-6" href="/dashboard">
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  const result = await getLesson(actor.id, courseId, lessonId);

  if (!result.ok) {
    if (result.code === 'lesson_not_found') notFound();

    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <div className="rounded-card border border-surface-line bg-surface-raised p-10 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">
            {result.code === 'entitlement_required'
              ? 'This lesson is part of the course'
              : 'This lesson is not available yet'}
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm text-ink-secondary">
            {result.code === 'entitlement_required'
              ? 'Enrol in the course to unlock every lesson and keep your progress.'
              : 'The course is being prepared. Please check back soon.'}
          </p>
          <Link className="btn-primary mt-6" href="/courses">
            Browse courses
          </Link>
        </div>
      </div>
    );
  }

  const { payload } = result;
  const enrolment = await getMyEnrolment(actor.id, courseId);
  const entitled = enrolment !== null;

  // Banner and curriculum data. An enrolled learner reads them from the enrolment detail;
  // a preview learner (no enrolment) gets the public course record, with no progress figures
  // invented for them.
  const courseData: LearnCourse = enrolment
    ? {
        title: enrolment.title,
        subtitle: null,
        level: null,
        slug: enrolment.slug,
        image: courseImage({
          thumbnailUrl: null,
          category: { slug: 'practical-learning' },
        }),
        instructorName: null,
        status: enrolment.status === 'completed' ? 'completed' : 'active',
        percent: enrolment.progress.percent,
        completedLessons: enrolment.progress.completedLessons,
        totalLessons: enrolment.progress.totalLessons,
        chapters: enrolment.chapters.map((chapter) => ({
          id: chapter.id,
          title: chapter.title,
          position: chapter.position,
          lessons: chapter.lessons.map((item) => ({
            id: item.id,
            title: item.title,
            durationSeconds: item.durationSeconds,
            completed: item.completed,
          })),
        })),
      }
    : {
        title: payload.lesson.title,
        subtitle: null,
        level: null,
        slug: '',
        image: courseImage({
          thumbnailUrl: null,
          category: { slug: 'practical-learning' },
        }),
        instructorName: null,
        status: null,
        percent: 0,
        completedLessons: 0,
        totalLessons: 0,
        chapters: [],
      };

  // For an enrolled learner we also know the public slug, photo and teacher from the
  // catalogue record. Fetch it by slug so the banner shows the real course photo and
  // teacher name, as the sample draws them.
  let bannerCourse = courseData;
  if (enrolment) {
    const publicCourse = await getCourseBySlug(enrolment.slug).catch(() => null);
    if (publicCourse) {
      bannerCourse = {
        ...courseData,
        subtitle: publicCourse.subtitle,
        level: publicCourse.level,
        image: courseImage(publicCourse),
        instructorName: publicCourse.instructor?.displayName ?? null,
      };
    }
  }

  return (
    <LessonLayout
      courseId={courseId}
      lesson={payload.lesson}
      navigation={payload.navigation}
      initialCompleted={payload.progress.completed}
      resumeAt={payload.progress.positionSeconds}
      entitled={entitled}
      course={bannerCourse}
      currentLessonId={lessonId}
    />
  );
}
