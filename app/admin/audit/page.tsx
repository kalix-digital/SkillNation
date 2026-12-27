import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminPageHeader } from '@/components/admin/admin-ui';
import { canAccess } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { listAudit } from '@/modules/admin';

export const metadata = { title: 'Audit log · Admin' };

/** Audit log (SN-FS-ADM-F70, SN-BR-701). Append-only: there is no edit or delete affordance. */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminAuditPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const first = (value: string | string[] | undefined) =>
    (Array.isArray(value) ? value[0] : value) ?? '';

  const action = first(params.action);
  const targetType = first(params.targetType);
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin/audit');
  // The layout admits every staff role; the audit log names its own readers.
  if (!canAccess(actor, 'audit')) redirect('/admin?error=forbidden');

  const entries = await listAudit(actor.id, { action, targetType, limit: '100' });

  return (
    <>
      <AdminPageHeader
        title="Audit log"
        description="Every privileged action, newest first. The log is append-only: there is no edit or delete affordance."
      />

      <form className="mt-5 grid gap-3 sm:flex sm:flex-wrap" action="/admin/audit" method="get">
        <input
          name="action"
          defaultValue={action}
          placeholder="Action (e.g. course.publish)"
          aria-label="Filter by action"
          className="w-full rounded-full border border-white/10 bg-surface-raised/80 px-4 py-2.5 text-sm placeholder:text-ink-muted sm:w-auto"
        />
        <input
          name="targetType"
          defaultValue={targetType}
          placeholder="Target type (course, account, category)"
          aria-label="Filter by target type"
          className="w-full rounded-full border border-white/10 bg-surface-raised/80 px-4 py-2.5 text-sm placeholder:text-ink-muted sm:w-auto"
        />
        <button type="submit" className="btn-primary !py-2.5 w-full sm:w-auto">
          Filter
        </button>
        <Link href="/admin/audit" className="btn-ghost !py-2.5 w-full sm:w-auto">
          Clear
        </Link>
      </form>

      <div
        role="region"
        aria-label="Audit log table"
        tabIndex={0}
        className="mt-6 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Audit log entries</caption>
          <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3">When</th>
              <th scope="col" className="px-4 py-3">Actor</th>
              <th scope="col" className="px-4 py-3">Action</th>
              <th scope="col" className="px-4 py-3">Target</th>
              <th scope="col" className="px-4 py-3">Change</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {entries.map((entry) => (
              <tr key={entry.id}>
                <td className="px-4 py-3 text-xs text-ink-muted">
                  {new Date(entry.createdAt).toLocaleString('en-NG')}
                </td>
                <td className="px-4 py-3 text-xs">{entry.actorEmail ?? 'system'}</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-violet-accent/15 px-2.5 py-1 text-[11px] font-semibold text-violet-accent">
                    {entry.action}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-ink-secondary">
                  {entry.targetType} {entry.targetId ? entry.targetId.slice(0, 8) : ''}
                </td>
                <td className="px-4 py-3 text-xs text-ink-secondary">
                  {entry.before ? JSON.stringify(entry.before) : '—'} →{' '}
                  {entry.after ? JSON.stringify(entry.after) : '—'}
                </td>
              </tr>
            ))}
            {entries.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-ink-secondary">
                  No entries match those filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
