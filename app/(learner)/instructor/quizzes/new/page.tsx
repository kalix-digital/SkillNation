import Link from 'next/link';
import { redirect } from 'next/navigation';
import { QuizEditor } from '@/components/instructor/quiz-editor';
import { getPageActor } from '@/lib/auth/page-actor';
import { canAuthorCourses } from '@/lib/instructor/guard';

export const metadata = { title: 'New stand-alone quiz' };
export const dynamic = 'force-dynamic';

/** Creates a stand-alone quiz (SN-QZ-001 Phase 2). Settings first; questions and links after. */
export default async function NewStandaloneQuizPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/instructor/quizzes/new');
  if (!canAuthorCourses(actor)) redirect('/instructor');

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      <Link href="/instructor/quizzes" className="text-xs font-semibold text-ink-muted underline">
        ← All quizzes
      </Link>
      <header className="mt-4 rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_52%,#2E1A5E_100%)] p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-accent">Stand-alone quiz</p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Create a stand-alone quiz</h1>
        <p className="mt-2 max-w-2xl text-sm text-white/70">
          A stand-alone quiz is not attached to a course. Signed-in learners take it through a share
          link you create after saving the quiz.
        </p>
      </header>
      <QuizEditor courseId={null} quiz={null} attempts={[]} scope="standalone" />
    </div>
  );
}
