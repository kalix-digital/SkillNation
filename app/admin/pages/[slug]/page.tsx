import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { AdminPageHeader, badgeFor } from '@/components/admin/admin-ui';
import { PageEditor } from '@/components/admin/page-editor';
import { PageVersions } from '@/components/admin/page-versions';
import { canAccess } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { aboutSourceIsWritten, getPage, pageHistory } from '@/modules/cms';

export const metadata = { title: 'Edit page · Admin' };

/**
 * One static page's editor (SN-SPC-001 §5.7). The form is the whole body — title, description,
 * intro, sections and FAQ groups — and the versions panel below it is the page's history, newest
 * first. Preview renders the saved draft through the same component the public pages use.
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

export default async function PageEditorRoute({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: SearchParams;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const ok = first(query.ok);
  const error = first(query.error);

  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=/admin/pages/${slug}`);
  if (!canAccess(actor, 'pages')) redirect('/admin?error=forbidden');

  const result = await getPage(actor.id, slug);
  if (!result.ok) {
    if (result.code === 'not_found') notFound();
    redirect('/admin/pages?error=forbidden');
  }

  const page = result.value;
  const history = await pageHistory(actor.id, page.slug);
  // P8-13: `/about` shows the design unless the switch on /admin/pages says otherwise, so the
  // editor says which one the public is looking at before a save surprises anyone.
  const aboutWritten = page.slug === 'about' ? await aboutSourceIsWritten() : false;

  return (
    <>
      <Link href="/admin/pages" className="text-sm text-ink-secondary hover:text-ink-primary">
        ← Pages
      </Link>

      <div className="mt-4">
        <AdminPageHeader
          eyebrow="Page editor"
          title={page.title}
          description={
            <>
              v{page.version} · last updated {formatDate(page.lastUpdated)} ·{' '}
              <Link href={`/${page.slug}`} className="underline hover:text-white">
                view the public page
              </Link>
            </>
          }
          actions={
            <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold capitalize ${badgeFor(page.status)}`}>
              {page.status}
            </span>
          }
        />
      </div>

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

      {page.status === 'draft' && (
        <p className="mt-4 rounded-2xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          This page is a draft: the public does not see it, and its last-updated date stays at the
          text that was last published.
        </p>
      )}

      {page.slug === 'about' && (
        <p className="mt-4 rounded-2xl border border-white/10 bg-surface-raised/80 px-4 py-3 text-sm text-ink-secondary">
          {aboutWritten ? (
            <>
              <code>/about</code> shows this text. Switch it to the standard design on{' '}
              <Link href="/admin/pages" className="text-ember-from hover:underline">
                Pages
              </Link>
              .
            </>
          ) : (
            <>
              <code>/about</code> shows the standard design, so this text is not on the site. An
              Administrator can switch it to the written page on{' '}
              <Link href="/admin/pages" className="text-ember-from hover:underline">
                Pages
              </Link>
              .
            </>
          )}
        </p>
      )}

      <PageEditor page={page} />

      <section className="mt-12">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
          <span aria-hidden="true" className="h-1.5 w-8 rounded-full bg-ember-gradient" />
          Versions
        </h2>
        <p className="mt-1 text-sm text-ink-secondary">
          Every save appends a version. Recovering one republishes its text as a new version, so the
          history is never rewritten.
        </p>
        <PageVersions slug={page.slug} versions={history.ok ? history.value : []} />
      </section>
    </>
  );
}
