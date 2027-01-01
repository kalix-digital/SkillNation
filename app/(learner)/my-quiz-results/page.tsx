import Link from 'next/link';
import { redirect } from 'next/navigation';
import { HubTabs, LEARNING_TABS } from '@/components/learner/hub-tabs';
import { getPageActor } from '@/lib/auth/page-actor';
import { formatInstant } from '@/lib/time/format';
import { pageTimeZone } from '@/lib/time/server';
import { listMyQuizResults, type QuizResultRow } from '@/modules/quiz';

export const metadata = { title: 'My Quiz Results' };
export const dynamic = 'force-dynamic';

/**
 * `/my-quiz-results` (learner sidebar route): the learner's submitted quiz attempts
 * (SN-QZ-001 Phase 1). Each row links back to the course quiz.
 */
export default async function MyQuizResultsPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/my-quiz-results');

  const timeZone = await pageTimeZone();
  const result = await listMyQuizResults(actor.id);
  const results: QuizResultRow[] = result.ok ? result.value : [];

  function when(value: string | null): string {
    if (!value) return '—';
    return formatInstant(value, { day: 'numeric', month: 'short', year: 'numeric' }, 'en-GB', timeZone);
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      <HubTabs label="My learning" tabs={LEARNING_TABS} />
      <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">Quiz Results</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        Every submitted course quiz attempt appears here with its score. Open a course quiz from its
        course page to take it or try again.
      </p>

      {results.length === 0 ? (
        <section className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/70 p-6">
          <p className="text-sm font-semibold text-ink-primary">No quiz results to show yet</p>
          <p className="mt-2 text-sm text-ink-secondary">
            When you submit a course quiz, its score and pass state are listed here.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/my-courses" className="btn-primary">
              Go to my courses
            </Link>
            <Link
              href="/my-certificates"
              className="inline-flex items-center rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-ink-primary hover:bg-surface-overlay"
            >
              View my certificates
            </Link>
          </div>
        </section>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/70">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="px-4 py-3">Quiz</th>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Score</th>
                <th className="px-4 py-3">Result</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {results.map((row) => (
                <tr key={row.attemptId} className="border-t border-white/5">
                  <td className="px-4 py-3 font-semibold text-ink-primary">{row.quizTitle}</td>
                  <td className="px-4 py-3 text-ink-secondary">{row.courseTitle ?? '—'}</td>
                  <td className="px-4 py-3 tabular-nums text-ink-primary">{row.scorePercent}%</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        row.passed ? 'bg-[#34D399]/20 text-[#6EE7B7]' : 'bg-amber-500/20 text-amber-200'
                      }`}
                    >
                      {row.passed ? 'Pass' : 'Fail'}
                    </span>
                    {row.status === 'timed_out' && (
                      <span className="ml-2 text-[11px] text-ink-muted">time ran out</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-ink-secondary">{when(row.submittedAt)}</td>
                  <td className="px-4 py-3 text-right">
                    {row.courseId && (
                      <Link
                        href={`/learn/${row.courseId}/quiz/${row.attemptId}`}
                        className="text-xs font-semibold text-violet-accent underline"
                      >
                        Review
                      </Link>
                    )}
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
