import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { StaticPage } from '@/components/site/static-page';
import { canAccess } from '@/lib/admin/guard';
import { getPageActor } from '@/lib/auth/page-actor';
import { getPage } from '@/modules/cms';

/**
 * The saved draft, drawn by the same `StaticPage` component the public pages use (SN-SPC-001 §5.7,
 * G6), so the preview cannot drift from the live page. It shows what is stored, not what is typed
 * into the form: save a draft to see its wording here.
 */
export const dynamic = 'force-dynamic';

export default async function PagePreviewRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=/admin/pages/${slug}/preview`);
  if (!canAccess(actor, 'pages')) redirect('/admin?error=forbidden');

  const result = await getPage(actor.id, slug);
  if (!result.ok) notFound();

  const page = result.value;

  return (
    <>
      <div className="mx-auto max-w-3xl px-6 pt-8">
        <Link
          href={`/admin/pages/${page.slug}`}
          className="text-sm text-ink-secondary hover:text-ink-primary"
        >
          ← Back to the editor
        </Link>
        <p className="mt-3 rounded-card border border-surface-line bg-surface-raised p-3 text-sm text-ink-secondary">
          Previewing the saved {page.status === 'draft' ? 'draft' : 'page'} at version {page.version}.
          The public sees this only once it is published.
        </p>
      </div>

      <StaticPage
        page={{
          slug: page.slug,
          title: page.title,
          description: page.description,
          lastUpdated: page.lastUpdated,
          intro: page.intro ?? undefined,
          sections: page.sections,
          faqs: page.faqs ?? undefined,
        }}
      />
    </>
  );
}
