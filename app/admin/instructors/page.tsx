import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminPageHeader, filterPill } from '@/components/admin/admin-ui';
import { InstructorQueue } from '@/components/admin/instructor-queue';
import { canDecide, canRevokeInstructor } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { listReviewQueue } from '@/modules/instructor';

export const metadata = { title: 'Instructors · Admin' };

/** Instructor applications (SN-FS-IM-F04/F05/F12, SN-UIS-001 §7, wireframes §8). */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const FILTERS = ['open', 'submitted', 'changes_requested', 'approved', 'rejected', 'all'];

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AdminInstructorsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const state = first(params.state) ?? 'open';
  const ok = first(params.ok);
  const error = first(params.error);

  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin/instructors');
  if (!canDecide(actor)) redirect('/admin?error=forbidden');

  const result = await listReviewQueue(actor.id, { state });
  const applications = result.ok ? result.applications : [];

  return (
    <>
      <AdminPageHeader
        title="Instructors"
        description="Applications wait oldest first. Approving creates the instructor profile and grants authoring; rejecting or requesting changes always carries a reason to the applicant."
      />

      {ok && (
        <p role="status" className="mt-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          {ok}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      )}

      <nav aria-label="Filter by application state" className="mt-5 flex flex-wrap gap-2">
        {FILTERS.map((filter) => (
          <Link
            key={filter}
            href={`/admin/instructors?state=${filter}`}
            aria-current={state === filter ? 'page' : undefined}
            className={`rounded-full border px-3 py-1.5 text-sm capitalize transition-colors ${filterPill(state === filter)}`}
          >
            {filter.replace('_', ' ')}
          </Link>
        ))}
      </nav>

      {!result.ok && (
        <p role="alert" className="mt-4 rounded-2xl border border-white/10 bg-surface-raised/80 px-4 py-3 text-sm text-ink-secondary">
          {result.message}
        </p>
      )}

      <InstructorQueue applications={applications} canRevoke={canRevokeInstructor(actor)} />
    </>
  );
}
