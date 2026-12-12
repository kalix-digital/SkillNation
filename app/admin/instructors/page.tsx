import Link from 'next/link';
import { redirect } from 'next/navigation';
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
      <h1 className="text-2xl font-semibold tracking-tight">Instructors</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        Applications wait oldest first. Approving creates the instructor profile and grants authoring;
        rejecting or requesting changes always carries a reason to the applicant.
      </p>

      {ok && <p className="mt-3 text-sm text-ember-from">{ok}</p>}
      {error && (
        <p role="alert" className="mt-3 text-sm text-ink-secondary">
          {error}
        </p>
      )}

      <nav aria-label="Filter by application state" className="mt-5 flex flex-wrap gap-2">
        {FILTERS.map((filter) => (
          <Link
            key={filter}
            href={`/admin/instructors?state=${filter}`}
            aria-current={state === filter ? 'page' : undefined}
            className={`rounded-full border px-3 py-1.5 text-sm capitalize ${
              state === filter ? 'border-ember-from text-ink-primary' : 'border-surface-line text-ink-secondary'
            }`}
          >
            {filter.replace('_', ' ')}
          </Link>
        ))}
      </nav>

      {!result.ok && (
        <p role="alert" className="mt-4 text-sm text-ink-secondary">{result.message}</p>
      )}

      <InstructorQueue applications={applications} canRevoke={canRevokeInstructor(actor)} />
    </>
  );
}
