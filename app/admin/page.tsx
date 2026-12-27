import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminAlert, AdminPageHeader, AdminStatTile } from '@/components/admin/admin-ui';
import { getPageActor } from '@/lib/auth/page-actor';
import { dashboardCounts, listAudit, operationalMetrics } from '@/modules/admin';

export const metadata = { title: 'Admin overview' };

/** Overview and basic operational reporting (SN-FS-ADM-F01…F03, SN-FR-148, SN-FR-151 R1). */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function TileIcon({ name }: { name: 'accounts' | 'enrolments' | 'courses' | 'published' | 'categories' }) {
  const common = {
    viewBox: '0 0 24 24',
    'aria-hidden': true as const,
    className: 'h-6 w-6',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
  };
  if (name === 'accounts') {
    return (
      <svg {...common}>
        <circle cx="9" cy="8.5" r="3" />
        <path strokeLinecap="round" d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.8a3 3 0 0 1 0 5.4M17.5 19a5 5 0 0 0-3-4.6" />
      </svg>
    );
  }
  if (name === 'enrolments') {
    return (
      <svg {...common}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 9 12 4.5 19.5 9M6 9.5V17m4-7.5V17m4-7.5V17m4-7.5V17M4 19.5h16" />
      </svg>
    );
  }
  if (name === 'courses') {
    return (
      <svg {...common}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 5.5A2 2 0 0 1 6.5 3.5H19v15.5H6.5a2 2 0 0 0-2 2V5.5Zm0 15.5A2 2 0 0 1 6.5 19H19M8 7.5h7" />
      </svg>
    );
  }
  if (name === 'published') {
    return (
      <svg {...common} strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 4.5h6v6h-6v-6Zm9 0h6v6h-6v-6Zm0 9h6v6h-6v-6Zm-9 0h6v6h-6v-6Z" />
    </svg>
  );
}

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
    {
      label: 'Accounts',
      value: counts.accounts,
      href: '/admin/users',
      icon: 'accounts' as const,
      tone: 'bg-[linear-gradient(140deg,#A855F7_0%,#6D28D9_100%)]',
    },
    {
      label: 'Enrolments',
      value: counts.enrolments,
      href: '/admin/users',
      icon: 'enrolments' as const,
      tone: 'bg-[linear-gradient(140deg,#FB923C_0%,#EA580C_100%)]',
    },
    {
      label: 'Courses',
      value: counts.courses,
      href: '/admin/courses',
      icon: 'courses' as const,
      tone: 'bg-[linear-gradient(140deg,#38C6F4_0%,#0E7CC4_100%)]',
    },
    {
      label: 'Published',
      value: counts.published,
      href: '/admin/courses?lifecycle=published',
      icon: 'published' as const,
      tone: 'bg-[linear-gradient(140deg,#34D399_0%,#0E9F5B_100%)]',
    },
    {
      label: 'Categories',
      value: counts.categories,
      href: '/admin/categories',
      icon: 'categories' as const,
      tone: 'bg-[linear-gradient(140deg,#F7C948_0%,#D98C08_100%)]',
    },
  ];

  const rows = [
    { label: 'Registrations', total: metrics.totals.accounts, days7: metrics.last7Days.registrations, days30: metrics.last30Days.registrations },
    { label: 'Enrolments', total: metrics.totals.enrolments, days7: metrics.last7Days.enrolments, days30: metrics.last30Days.enrolments },
    { label: 'Completions', total: metrics.totals.completions, days7: metrics.last7Days.completions, days30: metrics.last30Days.completions },
  ];

  return (
    <>
      <AdminPageHeader
        title="Overview"
        description="Platform statistics, operations and recent staff activity in one place."
        actions={
          <>
            <Link
              href="/admin/users"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              Users
            </Link>
            <Link
              href="/admin/courses"
              className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-0.5"
            >
              Courses <span aria-hidden="true">→</span>
            </Link>
          </>
        }
      />

      {error === 'forbidden' && (
        <AdminAlert tone="warning">
          That area is not open to your role. Ask a Super Administrator if you need it.
        </AdminAlert>
      )}

      <section aria-label="Platform figures" className="mt-6 grid gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {tiles.map((tile) => (
          <AdminStatTile
            key={tile.label}
            label={tile.label}
            value={tile.value}
            tone={tile.tone}
            href={tile.href}
            icon={<TileIcon name={tile.icon} />}
          />
        ))}
      </section>

      <section className="mt-8">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
          <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
          Operational reporting
        </h2>
        <p className="mt-1 text-sm text-ink-secondary">
          Registrations, enrolments and course completions from source records. Money figures live in
          Orders and the Ledger, which read their own source rows.
        </p>
        <div
          role="region"
          aria-label="Platform metrics table"
          tabIndex={0}
          className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
        >
          <table className="min-w-full text-left text-sm">
            <caption className="sr-only">Platform metrics for the last 7 days, 30 days and all time</caption>
            <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Metric</th>
                <th scope="col" className="px-4 py-3 font-medium">Last 7 days</th>
                <th scope="col" className="px-4 py-3 font-medium">Last 30 days</th>
                <th scope="col" className="px-4 py-3 font-medium">All time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {rows.map((row) => (
                <tr key={row.label}>
                  <td className="px-4 py-3 font-semibold">{row.label}</td>
                  <td className="px-4 py-3">{row.days7}</td>
                  <td className="px-4 py-3">{row.days30}</td>
                  <td className="px-4 py-3 font-semibold">{row.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
          <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
          Recent privileged activity
        </h2>
        {recent.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-white/10 bg-surface-raised/80 p-8 text-center">
            <p className="text-sm text-ink-secondary">No privileged actions recorded yet.</p>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-surface-raised/80">
            {recent.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center gap-2 px-4 py-3 text-sm">
                <span className="rounded-full bg-violet-accent/15 px-2.5 py-1 text-[11px] font-semibold text-violet-accent">
                  {entry.action}
                </span>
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
