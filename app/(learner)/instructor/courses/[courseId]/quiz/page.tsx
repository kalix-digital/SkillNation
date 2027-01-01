import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { QuizEditor } from '@/components/instructor/quiz-editor';
import { getPageActor } from '@/lib/auth/page-actor';
import { canAuthorCourses } from '@/lib/instructor/guard';
import {
  getCourseQuizForAuthoring,
  getQuizAuthoring,
  listQuizAttempts,
  type QuizAuthoring,
  type QuizAttemptSummary,
} from '@/modules/quiz';

export const metadata = { title: 'Course quiz' };
export const dynamic = 'force-dynamic';

/**
 * The instructor course quiz editor (SN-QZ-001 Phase 1): create or edit the course quiz, its
 * questions, see submitted attempts and export the results as Word, Excel or PDF.
 */
export default async function InstructorCourseQuizPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;

  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=/instructor/courses/${courseId}/quiz`);
  if (!canAuthorCourses(actor)) redirect('/instructor');

  const summary = await getCourseQuizForAuthoring(actor.id, courseId);
  if (summary === null) {
    // A valid course with no quiz row yet is fine; only an invalid id or a read failure is not.
    if (!/^[0-9a-f-]{36}$/i.test(courseId)) notFound();
  }

  let quiz: QuizAuthoring | null = null;
  let attempts: QuizAttemptSummary[] = [];
  if (summary) {
    quiz = await getQuizAuthoring(actor.id, summary.quizId);
    if (quiz) {
      const listed = await listQuizAttempts(actor.id, quiz.id);
      if (listed.ok) attempts = listed.value;
    }
  }

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/instructor/courses/${courseId}`}
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-surface-raised/70 px-4 py-2 text-xs font-semibold text-ink-secondary transition-colors hover:text-ink-primary"
        >
          ← Course editor
        </Link>
        <Link
          href="/instructor/courses"
          className="text-xs font-semibold text-ink-muted underline"
        >
          All your courses
        </Link>
      </div>

      <header className="mt-4 rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_52%,#2E1A5E_100%)] p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-accent">Course quiz</p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
          {quiz?.title ?? 'Set up the course quiz'}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-white/70">
          Students take this quiz after enrolling in the course. Choose a pass mark, optional time
          limit and attempt limit, then add questions. Correct answers are never shown before the
          student submits.
        </p>
      </header>

      <QuizEditor courseId={courseId} quiz={quiz} attempts={attempts} />
    </div>
  );
}
