import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getPageActor } from '@/lib/auth/page-actor';
import { canAuthorCourses } from '@/lib/instructor/guard';
import { listInstructorQuizzes } from '@/modules/quiz';

export const metadata = { title: 'Quizzes' };
export const dynamic = 'force-dynamic';

/**
 * Instructor quiz list (SN-QZ-001 Phase 2): the caller's course quizzes and stand-alone quizzes,
 * with a way to create a stand-alone quiz.
 */
export default async function InstructorQuizzesPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/instructor/quizzes');
  if (!canAuthorCourses(actor)) redirect('/instructor');

  const listed = await listInstructorQuizzes(actor.id);
  const quizzes = listed.ok ? listed.value : [];

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/instructor"
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-surface-raised/70 px-4 py-2 text-xs font-semibold text-ink-secondary transition-colors hover:text-ink-primary"
        >
          ← Instructor overview
        </Link>
        <Link
          href="/instructor/quizzes/new"
          className="inline-flex items-center justify-center rounded-full bg-[linear-gradient(90deg,#A855F7_0%,#6D28D9_100%)] px-5 py-2.5 text-sm font-semibold text-white"
        >
          + New stand-alone quiz
        </Link>
      </div>

      <header className="mt-4 rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_52%,#2E1A5E_100%)] p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-accent">Quizzes</p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Your quizzes</h1>
        <p className="mt-2 max-w-2xl text-sm text-white/70">
          Course quizzes are opened from the course editor. Stand-alone quizzes are shared with
          links that can carry a time window, an access code and a price.
        </p>
      </header>

      {quizzes.length === 0 ? (
        <section className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/70 p-6">
          <p className="text-sm font-semibold text-ink-primary">No quizzes yet</p>
          <p className="mt-2 text-sm text-ink-secondary">
            Create a stand-alone quiz, or add a quiz to one of your courses from its editor.
          </p>
        </section>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/70">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="px-4 py-3">Quiz</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Questions</th>
                <th className="px-4 py-3">Attempts</th>
                <th className="px-4 py-3">Links</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {quizzes.map((quiz) => (
                <tr key={quiz.quizId} className="border-t border-white/5">
                  <td className="px-4 py-3">
                    <span className="font-semibold text-ink-primary">{quiz.title}</span>
                    {quiz.courseTitle && (
                      <span className="block text-xs text-ink-muted">{quiz.courseTitle}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-ink-secondary">
                    {quiz.scope === 'standalone' ? 'Stand-alone' : 'Course'}
                  </td>
                  <td className="px-4 py-3 text-ink-secondary">{quiz.status}</td>
                  <td className="px-4 py-3 tabular-nums text-ink-secondary">{quiz.questionCount}</td>
                  <td className="px-4 py-3 tabular-nums text-ink-secondary">{quiz.attemptCount}</td>
                  <td className="px-4 py-3 tabular-nums text-ink-secondary">
                    {quiz.scope === 'standalone' ? quiz.linkCount : '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={
                        quiz.scope === 'standalone'
                          ? `/instructor/quizzes/${quiz.quizId}`
                          : `/instructor/courses/${quiz.courseId}/quiz`
                      }
                      className="text-xs font-semibold text-violet-accent underline"
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
