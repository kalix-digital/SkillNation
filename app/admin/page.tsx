import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getPageActor } from '@/lib/auth/page-actor';
import { dashboardCounts, listAudit, operationalMetrics } from '@/modules/admin';

export const metadata = { title: 'Admin overview' };

/** Overview and basic operational reporting (SN-FS-ADM-F01…F03, SN-FR-148, SN-FR-151 R1). */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminOverviewPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  // Every area guard redirects here with `?error=forbidden`; without a notice the staff member was
  // returned to a page that looked normal and never said why.
  const error = Array.isArray(params.error) ? params.error[0] : params.error;

  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin');

  const [counts, metrics, recent] = await Promise.all([
    dashboardCounts(actor.id),
    operationalMetrics(actor.id),
    listAudit(actor.id, { limit: '8' }),
  ]);

  const tiles = [
    { label: 'Accounts', value: counts.accounts, href: '/admin/users' },
    { label: 'Enrolments', value: counts.enrolments, href: '/admin/users' },
    { label: 'Courses', value: counts.courses, href: '/admin/courses' },
    { label: 'Published', value: counts.published, href: '/admin/courses?lifecycle=published' },
    { label: 'Categories', value: counts.categories, href: '/admin/categories' },
  ];

  const rows = [
    { label: 'Registrations', total: metrics.totals.accounts, days7: metrics.last7Days.registrations, days30: metrics.last30Days.registrations },
    { label: 'Enrolments', total: metrics.totals.enrolments, days7: metrics.last7Days.enrolments, days30: metrics.last30Days.enrolments },
    { label: 'Completions', total: metrics.totals.completions, days7: metrics.last7Days.completions, days30: metrics.last30Days.completions },
  ];

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>

      {error === 'forbidden' && (
        <p
          role="alert"
          className="mt-4 rounded-card border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-200"
        >
          That area is not open to your role. Ask a Super Administrator if you need it.
        </p>
      )}

      <ul className="mt-6 grid gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {tiles.map((tile) => (
          <li key={tile.label} className="rounded-card border border-surface-line bg-surface-raised p-5">
            <Link href={tile.href} className="text-sm text-ink-secondary hover:text-ink-primary">
              {tile.label}
            </Link>
            <p className="mt-2 text-3xl font-semibold">{tile.value}</p>
          </li>
        ))}
      </ul>

      <section className="mt-12">
        <h2 className="text-lg font-semibold">Operational reporting</h2>
        <p className="mt-1 text-sm text-ink-secondary">
          Registrations, enrolments and course completions from source records. Money figures live in
          Orders and the Ledger, which read their own source rows.
        </p>
        <div
          role="region"
          aria-label="Platform metrics table"
          tabIndex={0}
          className="mt-4 overflow-x-auto rounded-card border border-surface-line"
        >
          <table className="min-w-full text-left text-sm">
            <caption className="sr-only">Platform metrics for the last 7 days, 30 days and all time</caption>
            <thead className="bg-surface-muted text-ink-secondary">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Metric</th>
                <th scope="col" className="px-4 py-3 font-medium">Last 7 days</th>
                <th scope="col" className="px-4 py-3 font-medium">Last 30 days</th>
                <th scope="col" className="px-4 py-3 font-medium">All time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-line">
              {rows.map((row) => (
                <tr key={row.label}>
                  <td className="px-4 py-3 font-medium">{row.label}</td>
                  <td className="px-4 py-3">{row.days7}</td>
                  <td className="px-4 py-3">{row.days30}</td>
                  <td className="px-4 py-3">{row.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-12">
        <h2 className="text-lg font-semibold">Recent privileged activity</h2>
        {recent.length === 0 ? (
          <p className="mt-3 text-sm text-ink-secondary">No privileged actions recorded yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-surface-line rounded-card border border-surface-line">
            {recent.map((entry) => (
              <li key={entry.id} className="flex flex-wrap gap-2 px-4 py-3 text-sm">
                <span className="font-medium">{entry.action}</span>
                <span className="text-ink-secondary">
                  {entry.targetType} {entry.targetId?.slice(0, 8) ?? ''}
                </span>
                <span className="ml-auto text-xs text-ink-muted">
                  {entry.actorEmail ?? 'system'} · {new Date(entry.createdAt).toLocaleString('en-NG')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
