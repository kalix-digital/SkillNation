import Link from 'next/link';
import { redirect } from 'next/navigation';
import { setAboutPageSource } from '@/app/admin/actions';
import { AdminPageHeader, badgeFor } from '@/components/admin/admin-ui';
import { canAccess, canSwitchAboutSource } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { aboutSourceIsWritten, listPages } from '@/modules/cms';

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
  const aboutWritten = await aboutSourceIsWritten();
  const canSwitchAbout = canSwitchAboutSource(actor);

  return (
    <>
      <AdminPageHeader
        title="Pages"
        description="Policy and help content, edited here instead of in a deployment. A draft is invisible to the public until it is published."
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
      {!result.ok && (
        <p role="alert" className="mt-4 rounded-2xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          The pages could not be read. Try again.
        </p>
      )}

      {/* P8-13 follow-up: `/about` has two shapes, and this is the switch between them. */}
      <section
        aria-labelledby="about-source"
        className="mt-6 rounded-2xl border border-white/10 bg-surface-raised/80 p-5"
      >
        <h2 id="about-source" className="text-base font-bold">
          The About page
        </h2>
        <p className="mt-1 text-sm text-ink-secondary">
          Choose what a visitor sees at <Link href="/about" className="hover:text-ink-primary">/about</Link>.
        </p>

        {canSwitchAbout ? (
          <form action={setAboutPageSource} className="mt-4 space-y-4">
            <fieldset className="space-y-3">
              <legend className="sr-only">About page source</legend>
              <label className="flex items-start gap-3 text-sm">
                <input
                  type="radio"
                  name="source"
                  value="design"
                  defaultChecked={!aboutWritten}
                  className="mt-1"
                />
                <span>
                  <span className="font-medium text-ink-primary">The standard design</span>
                  <span className="block text-ink-secondary">
                    The page with the hero photo, the mission, vision and values cards, the story panel
                    and the closing call to action.
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-3 text-sm">
                <input
                  type="radio"
                  name="source"
                  value="written"
                  defaultChecked={aboutWritten}
                  className="mt-1"
                />
                <span>
                  <span className="font-medium text-ink-primary">The written page</span>
                  <span className="block text-ink-secondary">
                    The About text from the editor, with its &quot;last updated&quot; date. It must be
                    published, or <code>/about</code> answers not found.
                  </span>
                </span>
              </label>
            </fieldset>
            <button type="submit" className="btn-primary">
              Save choice
            </button>
            <p className="text-xs text-ink-muted">
              Currently showing: {aboutWritten ? 'the written page' : 'the standard design'}.
            </p>
          </form>
        ) : (
          <p className="mt-3 text-sm text-ink-secondary">
            Currently showing: {aboutWritten ? 'the written page' : 'the standard design'}. Only an
            Administrator can change this.
          </p>
        )}
      </section>

      <div
        role="region"
        aria-label="Static pages table"
        tabIndex={0}
        className="mt-6 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">The six static pages with status, version and last update</caption>
          <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Page</th>
              <th scope="col" className="px-4 py-3">Status</th>
              <th scope="col" className="px-4 py-3">Version</th>
              <th scope="col" className="px-4 py-3">Last updated</th>
              <th scope="col" className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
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
                  <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold capitalize ${badgeFor(page.status)}`}>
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
