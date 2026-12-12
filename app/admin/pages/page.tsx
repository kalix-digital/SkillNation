import Link from 'next/link';
import { redirect } from 'next/navigation';
import { canAccess } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { listPages } from '@/modules/cms';

export const metadata = { title: 'Pages · Admin' };

/**
 * Static page CMS index (SN-SPC-001 §5.7, SN-FR-150). The six pages the application serves, with
 * the status the public read depends on, the current version and the record's own last-updated date
 * (SN-MOD-001). Editing is Administrator and Course Manager work (D7).
 */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function formatDate(isoDate: string): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
}

export default async function AdminPagesPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const ok = first(params.ok);
  const error = first(params.error);

  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin/pages');
  if (!canAccess(actor, 'pages')) redirect('/admin?error=forbidden');

  const result = await listPages(actor.id);
  const pages = result.ok ? result.value : [];

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Pages</h1>
      <p className="mt-1 text-sm text-ink-secondary">
        Policy and help content, edited here instead of in a deployment. A draft is invisible to the
        public until it is published.
      </p>

      {ok && <p className="mt-3 text-sm text-ember-from">{ok}</p>}
      {error && (
        <p role="alert" className="mt-3 text-sm text-ink-secondary">
          {error}
        </p>
      )}
      {!result.ok && (
        <p role="alert" className="mt-3 text-sm text-ink-secondary">
          The pages could not be read. Try again.
        </p>
      )}

      <div
        role="region"
        aria-label="Static pages table"
        tabIndex={0}
        className="mt-6 overflow-x-auto rounded-card border border-surface-line"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">The six static pages with status, version and last update</caption>
          <thead className="bg-surface-raised text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Page</th>
              <th scope="col" className="px-4 py-3">Status</th>
              <th scope="col" className="px-4 py-3">Version</th>
              <th scope="col" className="px-4 py-3">Last updated</th>
              <th scope="col" className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-line">
            {pages.map((page) => (
              <tr key={page.slug}>
                <td className="px-4 py-3">
                  <Link
                    href={`/admin/pages/${page.slug}`}
                    className="font-medium hover:text-ember-from"
                  >
                    {page.title}
                  </Link>
                  <p className="text-xs text-ink-muted">
                    /{page.slug} ·{' '}
                    <Link href={`/${page.slug}`} className="hover:text-ink-secondary">
                      view page
                    </Link>
                  </p>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-xs capitalize ${
                      page.status === 'published'
                        ? 'border-emerald-400/40 text-emerald-300'
                        : 'border-surface-line text-ink-secondary'
                    }`}
                  >
                    {page.status}
                  </span>
                </td>
                <td className="px-4 py-3">v{page.version}</td>
                <td className="px-4 py-3">{formatDate(page.lastUpdated)}</td>
                <td className="px-4 py-3">
                  <Link
                    href={`/admin/pages/${page.slug}`}
                    className="btn-ghost !px-3 !py-1 text-xs"
                  >
                    Edit
                  </Link>
                </td>
              </tr>
            ))}
            {pages.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-ink-secondary">
                  No pages to show.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
