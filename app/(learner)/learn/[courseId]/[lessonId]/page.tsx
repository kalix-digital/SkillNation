import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ResendVerification } from '@/components/auth/resend-verification';
import { LessonPlayer } from '@/components/learning/lesson-player';
import { getPageActor } from '@/lib/auth/page-actor';
import { consumeRateLimit, LESSON_RULE, limitBucket } from '@/lib/rate-limit';
import { getMyEnrolment } from '@/modules/enrolment';
import { getLesson } from '@/modules/learning';

export const metadata = { title: 'Lesson' };

/** Player (SN-UIS-001 s5.2, SN-API-023). Lesson bodies are gated by the server, never the client. */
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

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/*
        The two-column split waits for xl: the learner sidebar is a 64 px rail up to lg and 260 px from lg,
        so splitting at lg in a 1024 px window would leave the player 364 px wide — narrower than the same
        window one pixel below the breakpoint (RWD-08).
      */}
      <div className="grid gap-8 xl:grid-cols-[1fr_320px]">
        <div>
          <p className="text-xs uppercase tracking-wide text-ink-muted">
            {entitled && enrolment.progress.totalLessons > 0
              ? `${enrolment.progress.completedLessons} of ${enrolment.progress.totalLessons} lessons · ${enrolment.progress.percent}%`
              : 'Preview lesson'}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            {payload.lesson.title}
          </h1>

          <div className="mt-5">
            <LessonPlayer
              courseId={courseId}
              lesson={payload.lesson}
              navigation={payload.navigation}
              initialCompleted={payload.progress.completed}
              initialPositionSeconds={payload.progress.positionSeconds}
              entitled={entitled}
              resumeAt={payload.progress.positionSeconds}
            />
          </div>
        </div>

        <aside aria-label="Curriculum" className="xl:sticky xl:top-24 xl:self-start">
          <div className="rounded-card border border-surface-line bg-surface-raised p-5">
            <p className="text-sm font-semibold">Curriculum</p>
            {enrolment ? (
              <ol className="mt-3 space-y-4">
                {enrolment.chapters.map((chapter) => (
                  <li key={chapter.id}>
                    <p className="text-xs uppercase tracking-wide text-ink-muted">
                      Chapter {chapter.position}
                    </p>
                    <p className="text-sm font-medium">{chapter.title}</p>
                    <ul className="mt-2 space-y-1">
                      {chapter.lessons.map((lesson) => {
                        const current = lesson.id === lessonId;
                        return (
                          <li key={lesson.id}>
                            <Link
                              href={`/learn/${courseId}/${lesson.id}`}
                              aria-current={current ? 'page' : undefined}
                              className={`flex items-start gap-2 rounded px-2 py-1.5 text-sm ${
                                current
                                  ? 'bg-surface-line/60 text-ink-primary'
                                  : 'text-ink-secondary hover:text-ink-primary'
                              }`}
                            >
                              <span aria-hidden="true" className="w-4 text-ember-from">
                                {lesson.completed ? '✓' : '•'}
                              </span>
                              <span>{lesson.title}</span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-3 text-sm text-ink-secondary">
                Enrol to see the full curriculum and track your progress.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
