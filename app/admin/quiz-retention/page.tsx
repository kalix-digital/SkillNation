import { redirect } from 'next/navigation';
import { AdminAlert, AdminPageHeader } from '@/components/admin/admin-ui';
import { canAccess } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { getQuizRetention } from '@/modules/quiz';
import { saveQuizRetentionAction } from './actions';

export const metadata = { title: 'Quiz retention · Admin' };
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Admin proctoring retention setting (SN-QZ-001 Phase 4 s9): how many days face photos and
 * proctor events are kept after the quiz window closes or the attempt ends, whichever is later.
 */
export default async function QuizRetentionPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin/quiz-retention');
  if (!canAccess(actor, 'quiz_retention')) redirect('/admin');

  const params = await searchParams;
  const saved = typeof params.saved === 'string';
  const error = typeof params.error === 'string' ? params.error : null;
  const result = await getQuizRetention(actor.id);
  const retention = result.ok ? result.value : null;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="System"
        title="Quiz proctoring retention"
        description="How long quiz face photos and proctor events are kept. The window starts when the quiz window closes or the attempt ends, whichever is later. Attempts, scores and answers are kept."
      />
      {saved ? <AdminAlert tone="success">Retention saved.</AdminAlert> : null}
      {error ? <AdminAlert tone="error">{error}</AdminAlert> : null}
      {!retention ? (
        <AdminAlert tone="error">The retention setting could not be loaded.</AdminAlert>
      ) : (
        <section className="rounded-2xl border border-white/10 bg-surface-raised/80 p-5">
          <form action={saveQuizRetentionAction} className="flex flex-wrap items-end gap-3">
            <label className="text-xs font-semibold text-ink-secondary">
              Retention days (1–3650)
              <input
                type="number"
                name="retentionDays"
                min={1}
                max={3650}
                required
                defaultValue={retention.retentionDays}
                className="mt-1 block w-40 rounded-xl border border-white/10 bg-surface-base/60 px-3 py-2 text-sm text-ink-primary"
              />
            </label>
            <button
              type="submit"
              className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-ink-primary"
            >
              Save retention
            </button>
          </form>
          <p className="mt-3 text-xs text-ink-muted">
            {retention.updatedAt
              ? `Last changed ${new Date(retention.updatedAt).toISOString().slice(0, 10)}.`
              : 'Using the default 30 days.'}{' '}
            A new value also applies to photos and events already held.
          </p>
        </section>
      )}
    </div>
  );
}
