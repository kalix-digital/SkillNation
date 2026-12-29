import Link from 'next/link';
import { redirect } from 'next/navigation';
import { HubTabs, LEARNING_TABS } from '@/components/learner/hub-tabs';
import { getPageActor } from '@/lib/auth/page-actor';

export const metadata = { title: 'My Quiz Results' };
export const dynamic = 'force-dynamic';

/**
 * `/my-quiz-results` (learner sidebar route). Quiz attempts are stored in `assessment.attempts`
 * for certificate checks, but this build has no learner quiz-taking screen or results read yet.
 * The route exists so the sidebar does not point at a 404 and shows the honest state.
 */
export default async function MyQuizResultsPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/my-quiz-results');

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      <HubTabs label="My learning" tabs={LEARNING_TABS} />
      <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">Quiz Results</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        Quiz results appear here when a course quiz is available to take and you submit an attempt.
      </p>
      <section className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/70 p-6">
        <p className="text-sm font-semibold text-ink-primary">No quiz results to show yet</p>
        <p className="mt-2 text-sm text-ink-secondary">
          This build does not include a learner quiz-taking screen yet, so no attempts are listed here.
          Certificates you have earned are on your certificates page.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/my-certificates" className="btn-primary">
            View my certificates
          </Link>
          <Link
            href="/my-courses"
            className="inline-flex items-center rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-ink-primary hover:bg-surface-overlay"
          >
            Go to my courses
          </Link>
        </div>
      </section>
    </div>
  );
}
