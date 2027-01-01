import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ProctoringReview } from '@/components/instructor/proctoring-review';
import { getPageActor } from '@/lib/auth/page-actor';
import { canAuthorCourses } from '@/lib/instructor/guard';
import { getProctoringSummary, getQuizAuthoring, type QuizProctoringSummary } from '@/modules/quiz';

export const metadata = { title: 'Quiz proctoring' };
export const dynamic = 'force-dynamic';

/**
 * The instructor proctoring review (SN-QZ-001 Phase 4 s8): one quiz's attempts with behaviour
 * counts, risk flags, events and private face photos. Works for course and stand-alone quizzes.
 */
export default async function QuizProctoringPage({
  params,
}: {
  params: Promise<{ quizId: string }>;
}) {
  const { quizId } = await params;

  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=/instructor/quizzes/${quizId}/proctoring`);
  if (!canAuthorCourses(actor)) redirect('/instructor');

  const quiz = await getQuizAuthoring(actor.id, quizId);
  if (!quiz) notFound();

  const summary = await getProctoringSummary(actor.id, quiz.id);
  if (!summary.ok) notFound();
  const data: QuizProctoringSummary = summary.value;
  const backHref =
    quiz.scope === 'standalone' ? `/instructor/quizzes/${quiz.id}` : `/instructor/courses/${quiz.courseId}/quiz`;

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={backHref} className="text-xs font-semibold text-ink-muted underline">
          ← Back to quiz editor
        </Link>
        <Link href="/instructor" className="text-xs font-semibold text-ink-muted underline">
          Instructor overview
        </Link>
      </div>

      <header className="mt-4 rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_52%,#2E1A5E_100%)] p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-accent">Proctoring review</p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">{data.title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-white/70">
          {data.proctoringEnabled
            ? `Behaviour events and face photos for each attempt. Photos and events are deleted after ${data.retentionDays} days.`
            : 'Proctoring was not enabled for this quiz. The list below shows what was recorded.'}
          {' '}Face matching is not automatic: compare the reference photo with the captures and mark a
          mismatch when they do not match.
        </p>
      </header>

      <div className="mt-6">
        <ProctoringReview attempts={data.attempts} />
      </div>
    </div>
  );
}
