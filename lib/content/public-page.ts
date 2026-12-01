import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPublicPage, type PageSlug, type PublicPage } from '@/modules/cms';
import { getSiteUrl } from '@/lib/site-url';

/**
 * The public read the six policy/help pages share (SN-SPC-001 §5.5, D6).
 *
 * It reads `content.public_page(slug)` per request, so an edit published in the console reaches the
 * page without a deployment. A draft, a page scheduled for later and an unknown slug all answer
 * `null` from the function (S2, S3), so every one of those cases is this route's 404 — the page
 * cannot be used to probe what staff are editing.
 *
 * `cache` is React's request-scoped memo, so the metadata pass and the render share one query,
 * which is what D6 counts as acceptable cost for a policy page.
 */
export const readPublicPage = cache(async (slug: PageSlug): Promise<PublicPage> => {
  const page = await getPublicPage(slug);
  if (!page) notFound();
  return page;
});

/**
 * The metadata and canonical URL come from the record too, so a retitled page changes its title tag
 * in the same publish (slice E). `force-dynamic` on each route keeps this out of the build.
 */
export async function publicPageMetadata(slug: PageSlug): Promise<Metadata> {
  const page = await readPublicPage(slug);
  const url = `${getSiteUrl()}/${slug}`;

  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: url },
    openGraph: { title: page.title, description: page.description, url, type: 'website' },
  };
}
