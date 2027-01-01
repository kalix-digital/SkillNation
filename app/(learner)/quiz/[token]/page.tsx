import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ResendVerification } from '@/components/auth/resend-verification';
import { QuizLinkActions } from '@/components/learner/quiz-link-actions';
import { getPageActor } from '@/lib/auth/page-actor';
import { formatMoney } from '@/lib/money';
import { formatInstant } from '@/lib/time/format';
import { pageTimeZone } from '@/lib/time/server';
import { getQuizLinkForStudent } from '@/modules/quiz';

export const metadata = { title: 'Quiz link' };
export const dynamic = 'force-dynamic';

/**
 * A stand-alone quiz link (SN-QZ-001 Phase 2 s5-s6): the timing window, the access code gate, the
 * payment gate, then start or resume. Only signed-in accounts with a verified email can start.
 */
export default async function QuizLinkPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=${encodeURIComponent(`/quiz/${token}`)}`);

  const link = await getQuizLinkForStudent(actor.id, token);
  if (!link) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="rounded-card border border-surface-line bg-surface-raised p-8 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">This quiz link is not available</h1>
          <p className="mx-auto mt-3 max-w-md text-sm text-ink-secondary">
            The link was revoked, the quiz is not published, or the address is not correct. Ask the
            instructor for a current link.
          </p>
          <Link href="/dashboard" className="btn-primary mt-5 inline-block">
            Go to dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (!actor.emailVerified) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <div className="rounded-card border border-surface-line bg-surface-raised p-8 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Verify your email to take a quiz</h1>
          <p className="mx-auto mt-3 max-w-md text-sm text-ink-secondary">
            Confirm your email address before you take a quiz.
          </p>
          <div className="mt-5 flex justify-center">
            <ResendVerification email={actor.email} />
          </div>
        </div>
      </div>
    );
  }

  const timeZone = await pageTimeZone();
  function when(value: string | null): string {
    if (!value) return '—';
    return formatInstant(
      value,
      { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' },
      'en-GB',
      timeZone,
    );
  }

  const priceLabel =
    link.priceMinor !== null && link.currency
      ? formatMoney({ amount: link.priceMinor, currency: link.currency })
      : null;
  const attemptsLimit =
    link.maxAttempts !== null && link.attemptLimit !== null
      ? Math.min(link.maxAttempts, link.attemptLimit)
      : (link.maxAttempts ?? link.attemptLimit);
  const attemptsLeft = attemptsLimit === null ? null : Math.max(0, attemptsLimit - link.attemptsUsed);
  const canStart = link.windowState === 'open' && (attemptsLeft === null || attemptsLeft > 0);
  const gated = (link.requiresCode && !link.codeVerified) || (link.paymentRequired && !link.paid);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link href="/dashboard" className="text-xs font-semibold text-ink-muted underline">
        ← Dashboard
      </Link>

      <section className="relative mt-4 overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_52%,#2E1A5E_100%)] p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-accent">Online quiz</p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">{link.title}</h1>
        <p className="mt-2 text-sm text-white/70">
          Pass mark {link.passPercent}% · {link.questionCount} questions
          {link.timeLimitMinutes ? ` · ${link.timeLimitMinutes} minutes` : ' · no time limit'}
          {attemptsLimit !== null ? ` · ${attemptsLimit} attempts allowed` : ' · unlimited attempts'}
        </p>
        <p className="mt-1 text-xs text-white/55">
          {link.opensAt ? `Opens ${when(link.opensAt)}` : 'No opening time'} ·{' '}
          {link.closesAt ? `Closes ${when(link.closesAt)}` : 'No closing time'}
        </p>

        <dl className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Attempts used</dt>
            <dd className="mt-1 text-lg font-bold text-white">
              {link.attemptsUsed}
              {attemptsLimit !== null ? ` / ${attemptsLimit}` : ''}
            </dd>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Best score</dt>
            <dd className="mt-1 text-lg font-bold text-white">
              {link.bestPercent === null ? '—' : `${link.bestPercent}%`}
            </dd>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Status</dt>
            <dd className="mt-1 text-lg font-bold text-white">
              {link.passed ? 'Passed' : link.attemptsUsed > 0 ? 'Try again' : 'Not attempted'}
            </dd>
          </div>
        </dl>

        {link.windowState === 'not_open_yet' && (
          <p className="mt-5 text-sm text-white/75">
            This quiz is not open yet. It opens on {when(link.opensAt)}.
          </p>
        )}
        {link.windowState === 'closed' && (
          <p className="mt-5 text-sm text-white/75">This quiz is closed.</p>
        )}

        {link.windowState === 'open' && link.inProgressAttemptId && (
          <div className="mt-5">
            <Link
              href={`/quiz/${token}/attempt/${link.inProgressAttemptId}`}
              className="btn-primary inline-flex"
            >
              Resume quiz
            </Link>
          </div>
        )}

        {link.windowState === 'open' &&
          !link.inProgressAttemptId &&
          attemptsLeft !== null &&
          attemptsLeft <= 0 && (
            <p className="mt-5 text-sm text-white/70">
              You have used all attempts for this quiz.
            </p>
          )}

        {link.windowState === 'open' && !link.inProgressAttemptId && canStart && (
          <QuizLinkActions
            token={token}
            requiresCode={link.requiresCode}
            codeVerified={link.codeVerified}
            paymentRequired={link.paymentRequired}
            paid={link.paid}
            priceLabel={priceLabel}
            canStart={canStart}
            inProgress={false}
          />
        )}

        {link.windowState === 'open' && !gated && link.inProgressAttemptId && (
          <p className="mt-3 text-xs text-white/55">
            You have an attempt in progress. Resume it above, or submit it before the link closes.
          </p>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/70 p-5 text-sm text-ink-secondary">
        <p className="font-semibold text-ink-primary">Before you start</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Answer the questions in one sitting. If a time limit is set, or the link closes, the quiz submits itself.</li>
          <li>You see the correct answers and your score only after you submit.</li>
          <li>Your result appears in your quiz results.</li>
        </ul>
        <Link href="/my-quiz-results" className="mt-4 inline-block text-xs font-semibold text-violet-accent underline">
          View all my quiz results
        </Link>
      </section>
    </div>
  );
}
