import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { QuizRunner } from '@/components/learner/quiz-runner';
import { getPageActor } from '@/lib/auth/page-actor';
import { getAttempt } from '@/modules/quiz';

export const metadata = { title: 'Take quiz' };
export const dynamic = 'force-dynamic';

/** One stand-alone quiz attempt (SN-QZ-001 Phase 2): questions while in progress, result after submit. */
export default async function QuizLinkAttemptPage({
  params,
}: {
  params: Promise<{ token: string; attemptId: string }>;
}) {
  const { token, attemptId } = await params;
  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=${encodeURIComponent(`/quiz/${token}/attempt/${attemptId}`)}`);

  const attempt = await getAttempt(actor.id, attemptId);
  if (!attempt) notFound();

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href={`/quiz/${token}`} className="text-xs font-semibold text-ink-muted underline">
          ← Quiz link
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
