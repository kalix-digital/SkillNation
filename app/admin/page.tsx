import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getPageActor } from '@/lib/auth/page-actor';
import { dashboardCounts, listAudit } from '@/modules/admin';

/** Overview (SN-FS-ADM-F01…F03). Financial tiles arrive with R3. */
export const dynamic = 'force-dynamic';

export default async function AdminOverviewPage() {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin');

  const [counts, recent] = await Promise.all([
    dashboardCounts(actor.id),
    listAudit(actor.id, { limit: '8' }),
  ]);

  const tiles = [
    { label: 'Accounts', value: counts.accounts, href: '/admin/users' },
    { label: 'Enrolments', value: counts.enrolments, href: '/admin/users' },
    { label: 'Courses', value: counts.courses, href: '/admin/courses' },
    { label: 'Published', value: counts.published, href: '/admin/courses?lifecycle=published' },
    { label: 'Categories', value: counts.categories, href: '/admin/categories' },
  ];

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>

      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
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
