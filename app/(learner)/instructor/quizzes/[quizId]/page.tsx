import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { QuizEditor } from '@/components/instructor/quiz-editor';
import { getPageActor } from '@/lib/auth/page-actor';
import { canAuthorCourses } from '@/lib/instructor/guard';
import {
  getQuizAuthoring,
  listQuizAttempts,
  listQuizLinks,
  type QuizAttemptSummary,
  type QuizLink,
} from '@/modules/quiz';

export const metadata = { title: 'Edit stand-alone quiz' };
export const dynamic = 'force-dynamic';

/**
 * The stand-alone quiz editor (SN-QZ-001 Phase 2): settings, questions, share links with timing,
 * access code and payment, submitted attempts and export.
 */
export default async function StandaloneQuizEditorPage({
  params,
}: {
  params: Promise<{ quizId: string }>;
}) {
  const { quizId } = await params;

  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=/instructor/quizzes/${quizId}`);
  if (!canAuthorCourses(actor)) redirect('/instructor');

  const quiz = await getQuizAuthoring(actor.id, quizId);
  if (!quiz) notFound();
  if (quiz.scope !== 'standalone') {
    redirect(`/instructor/courses/${quiz.courseId}/quiz`);
  }

  let attempts: QuizAttemptSummary[] = [];
  let links: QuizLink[] = [];
  const [attemptList, linkList] = await Promise.all([
    listQuizAttempts(actor.id, quiz.id),
    listQuizLinks(actor.id, quiz.id),
  ]);
  if (attemptList.ok) attempts = attemptList.value;
  if (linkList.ok) links = linkList.value;

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/instructor/quizzes" className="text-xs font-semibold text-ink-muted underline">
          ← All quizzes
        </Link>
        <Link href="/instructor" className="text-xs font-semibold text-ink-muted underline">
          Instructor overview
        </Link>
      </div>

      <header className="mt-4 rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_52%,#2E1A5E_100%)] p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-accent">Stand-alone quiz</p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">{quiz.title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-white/70">
          Add questions, then create share links. Each link can have its own time window, attempt
          limit, access code and price.
        </p>
      </header>

      <QuizEditor
        courseId={null}
        quiz={quiz}
        attempts={attempts}
        scope="standalone"
        links={links}
      />
    </div>
  );
}
