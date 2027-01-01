import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ResendVerification } from '@/components/auth/resend-verification';
import { QuizStart } from '@/components/learner/quiz-start';
import { getPageActor } from '@/lib/auth/page-actor';
import { getCourseQuiz } from '@/modules/quiz';

export const metadata = { title: 'Course quiz' };
export const dynamic = 'force-dynamic';

/** The learner's entry point for the course quiz (SN-QZ-001 Phase 1). */
export default async function CourseQuizPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=/learn/${courseId}/quiz`);

  if (!actor.emailVerified) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <div className="rounded-card border border-surface-line bg-surface-raised p-8 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Verify your email to take a quiz</h1>
          <p className="mx-auto mt-3 max-w-md text-sm text-ink-secondary">
            Confirm your email address before you take a course quiz.
          </p>
          <div className="mt-5 flex justify-center">
            <ResendVerification email={actor.email} />
          </div>
        </div>
      </div>
    );
  }

  const quiz = await getCourseQuiz(actor.id, courseId);

  if (!quiz) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="rounded-card border border-surface-line bg-surface-raised p-8 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">No quiz is open for this course yet</h1>
          <p className="mx-auto mt-3 max-w-md text-sm text-ink-secondary">
            Either you are not enrolled in this course, or the instructor has not published its quiz.
            Check your enrolled courses or come back later.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link href="/my-courses" className="btn-primary">
              My courses
            </Link>
            <Link href="/my-quiz-results" className="inline-flex items-center rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-ink-primary hover:bg-surface-overlay">
              Quiz results
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const attemptsLeft =
    quiz.attemptLimit === null ? null : Math.max(0, quiz.attemptLimit - quiz.attemptsUsed);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link href={`/learn/${courseId}`} className="text-xs font-semibold text-ink-muted underline">
        ← Back to course
      </Link>

      <section className="relative mt-4 overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_52%,#2E1A5E_100%)] p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-accent">Course quiz</p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">{quiz.title}</h1>
        <p className="mt-2 text-sm text-white/70">
          Pass mark {quiz.passPercent}% · {quiz.questionCount} questions
          {quiz.timeLimitMinutes ? ` · ${quiz.timeLimitMinutes} minutes` : ' · no time limit'}
          {quiz.attemptLimit !== null ? ` · ${quiz.attemptLimit} attempts allowed` : ' · unlimited attempts'}
        </p>

        <dl className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Attempts used</dt>
            <dd className="mt-1 text-lg font-bold text-white">
              {quiz.attemptsUsed}
              {quiz.attemptLimit !== null ? ` / ${quiz.attemptLimit}` : ''}
            </dd>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Best score</dt>
            <dd className="mt-1 text-lg font-bold text-white">
              {quiz.bestPercent === null ? '—' : `${quiz.bestPercent}%`}
            </dd>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Status</dt>
            <dd className="mt-1 text-lg font-bold text-white">
              {quiz.passed ? 'Passed' : quiz.attemptsUsed > 0 ? 'Try again' : 'Not attempted'}
            </dd>
          </div>
        </dl>

        {quiz.inProgressAttemptId ? (
          <div className="mt-5">
            <Link
              href={`/learn/${courseId}/quiz/${quiz.inProgressAttemptId}`}
              className="btn-primary inline-flex"
            >
              Resume quiz
            </Link>
          </div>
        ) : attemptsLeft !== null && attemptsLeft <= 0 ? (
          <p className="mt-5 text-sm text-white/70">
            You have used all attempts for this quiz. The instructor can reset the limit if needed.
          </p>
        ) : (
          <QuizStart courseId={courseId} inProgress={false} passed={quiz.passed} />
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/70 p-5 text-sm text-ink-secondary">
        <p className="font-semibold text-ink-primary">Before you start</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Answer the questions in one sitting. If a time limit is set, the quiz submits itself when time runs out.</li>
          <li>You see the correct answers and your score only after you submit.</li>
          <li>If you pass, your result counts toward the course certificate when the course requires the quiz.</li>
        </ul>
        <Link href="/my-quiz-results" className="mt-4 inline-block text-xs font-semibold text-violet-accent underline">
          View all my quiz results
        </Link>
      </section>
    </div>
  );
}
