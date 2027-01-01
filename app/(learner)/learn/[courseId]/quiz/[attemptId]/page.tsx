import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { QuizRunner } from '@/components/learner/quiz-runner';
import { getPageActor } from '@/lib/auth/page-actor';
import { getAttempt } from '@/modules/quiz';

export const metadata = { title: 'Take quiz' };
export const dynamic = 'force-dynamic';

/** One quiz attempt: the questions while in progress, or the result after submit (SN-QZ-001 Phase 1). */
export default async function QuizAttemptPage({
  params,
}: {
  params: Promise<{ courseId: string; attemptId: string }>;
}) {
  const { courseId, attemptId } = await params;
  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=/learn/${courseId}/quiz/${attemptId}`);

  const attempt = await getAttempt(actor.id, attemptId);
  if (!attempt) notFound();

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href={`/learn/${courseId}/quiz`} className="text-xs font-semibold text-ink-muted underline">
          ← Course quiz
        </Link>
        <Link href="/my-quiz-results" className="text-xs font-semibold text-ink-muted underline">
          All results
        </Link>
      </div>
      <h1 className="mt-3 text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">{attempt.title}</h1>
      <p className="mt-1 text-sm text-ink-secondary">
        {attempt.status === 'in_progress'
          ? 'Choose your answers and submit when you are ready.'
          : 'Your quiz has been submitted.'}
      </p>
      <div className="mt-5">
        <QuizRunner attempt={attempt} />
      </div>
    </div>
  );
}
