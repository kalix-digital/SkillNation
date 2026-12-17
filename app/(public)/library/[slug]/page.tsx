import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CourseCard } from '@/components/catalogue/course-card';
import { LibraryDescription } from '@/components/library/library-description';
import { CopyLibraryLink, ResourceAccess } from '@/components/library/resource-access';
import { getSiteUrl } from '@/lib/site-url';
import { libraryEnabled } from '@/lib/settings';
import { listCategories, listCourses, type CourseSummary } from '@/modules/catalogue';
import { listTools, type Tool } from '@/modules/tools';
import { formatBlogDate, listRelatedBlogCardsByTaxonomy, type BlogCard } from '@/modules/blog';
import {
  formatFileSize,
  getPublicResource,
  resourceTypeLabel,
  rightsBasisLabel,
  signLibraryCover,
} from '@/modules/library';

/**
 * Public Library resource detail (P14-5, SN-FS-LIB-001 F07–F11, F16, F17, F20; SN-UIS-001 §3.7).
 *
 * Shows the stored metadata, safe Markdown description, access action, copy link, report link and
 * related published courses/tools only when real matches exist. Unpublished or archived resources
 * and a closed flag answer 404. There is no price, checkout or buy control.
 */
export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!(await libraryEnabled())) return { title: 'Resource not found' };
  const resource = await getPublicResource(slug).catch(() => null);
  if (!resource) return { title: 'Resource not found' };

  const url = `${getSiteUrl()}/library/${resource.slug}`;
  return {
    title: resource.title,
    description: resource.summary,
    alternates: { canonical: url },
    openGraph: {
      title: `${resource.title} · SkillNation`,
      description: resource.summary,
      url,
      type: 'article',
    },
  };
}

export default async function LibraryResourcePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!(await libraryEnabled())) notFound();

  const resource = await getPublicResource(slug).catch((error) => {
    console.error('[library] detail read failed:', error instanceof Error ? error.message : 'unknown error');
    throw error;
  });
  if (!resource) notFound();

  const cover = await signLibraryCover(resource.coverImagePath).catch(() => null);

  let relatedCourses: CourseSummary[] = [];
  let relatedTools: Tool[] = [];
  let relatedPosts: BlogCard[] = [];
  try {
    relatedPosts = await listRelatedBlogCardsByTaxonomy(
      resource.category.slug,
      resource.tags.map((tag) => tag.slug),
      3,
    );
  } catch (error) {
    console.error('[library] related articles read failed:', error instanceof Error ? error.message : 'unknown error');
  }
  if (resource.academy) {
    const academySlug = resource.academy.slug;
    try {
      const { result, error } = await listCourses({ academy: academySlug, sort: 'popular', limit: '3' });
      if (!error) relatedCourses = result.items;
    } catch (error) {
      console.error('[library] related courses read failed:', error instanceof Error ? error.message : 'unknown error');
    }
    try {
      const [categories, tools] = await Promise.all([listCategories(), listTools({})]);
      const slugs = new Set(
        categories.filter((category) => category.academy?.slug === academySlug).map((category) => category.slug),
      );
      relatedTools = tools.items
        .filter((tool) => tool.relatedCategorySlug !== null && slugs.has(tool.relatedCategorySlug))
        .slice(0, 3);
    } catch (error) {
      console.error('[library] related tools read failed:', error instanceof Error ? error.message : 'unknown error');
    }
  }

  const fileSize = formatFileSize(resource.fileSizeBytes);
  const url = `${getSiteUrl()}/library/${resource.slug}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: resource.title,
    description: resource.summary,
    url,
    author: { '@type': 'Person', name: resource.authorName },
    publisher: { '@type': 'Organization', name: resource.sourceName },
    license: resource.licenceUrl ?? resource.licenceName,
    isAccessibleForFree: true,
    datePublished: resource.publishedAt,
    genre: resource.category.name,
  };

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <section className="relative overflow-hidden border-b border-white/5 bg-[radial-gradient(120%_120%_at_85%_0%,rgba(124,58,237,0.22)_0%,rgba(10,10,15,0)_55%)]">
        <div className="mx-auto max-w-page px-5 pb-9 pt-8 sm:px-8 lg:pb-10">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
            <Link href="/" className="hover:text-ink-primary">
              Home
            </Link>
            <span aria-hidden="true" className="text-ink-muted">
              ›
            </span>
            <Link href="/library" className="hover:text-ink-primary">
              Knowledge Library
            </Link>
            <span aria-hidden="true" className="text-ink-muted">
              ›
            </span>
            <span className="text-ink-primary">{resource.title}</span>
          </nav>

          <div className="mt-5 flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide">
            <span className="rounded-full bg-violet-accent/20 px-3 py-1 text-violet-accent">
              {resourceTypeLabel(resource.resourceType)}
            </span>
            <Link
              href={`/library?category=${resource.category.slug}`}
              className="rounded-full border border-white/15 px-3 py-1 text-ink-secondary hover:text-ink-primary"
            >
              {resource.category.name}
            </Link>
            {resource.academy && (
              <Link
                href={`/academies/${resource.academy.slug}`}
                className="rounded-full border border-white/15 px-3 py-1 text-ink-secondary hover:text-ink-primary"
              >
                {resource.academy.name}
              </Link>
            )}
          </div>

          <h1 className="mt-3 max-w-4xl text-[2.1rem] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-5xl">
            {resource.title}
          </h1>
          <p className="mt-4 max-w-3xl text-base font-medium leading-relaxed text-ink-secondary sm:text-lg">
            {resource.summary}
          </p>
        </div>
      </section>

      <div className="mx-auto grid max-w-page gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          {cover && (
            <figure className="mb-6 overflow-hidden rounded-2xl border border-white/10">
              {/* Signed cover URL from private storage. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={cover} alt="" className="h-auto max-h-[360px] w-full object-cover" />
            </figure>
          )}

          <section aria-labelledby="resource-description">
            <h2 id="resource-description" className="text-xl font-bold tracking-tight">
              About this resource
            </h2>
            <div className="mt-3">
              <LibraryDescription body={resource.description} />
            </div>
          </section>

          <section aria-labelledby="resource-rights" className="mt-8 rounded-2xl border border-white/10 bg-surface-raised/50 p-5">
            <h2 id="resource-rights" className="flex items-center gap-2 text-base font-bold text-ink-primary">
              <span aria-hidden="true" className="inline-block h-1 w-5 rounded bg-ember-from" />
              Rights and source
            </h2>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase tracking-wide text-ink-muted">Author</dt>
                <dd className="mt-0.5 text-ink-primary">{resource.authorName}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-ink-muted">Source</dt>
                <dd className="mt-0.5 text-ink-primary">{resource.sourceName}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-ink-muted">Licence</dt>
                <dd className="mt-0.5 text-ink-primary">
                  {resource.licenceUrl ? (
                    <a
                      href={resource.licenceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-violet-accent underline hover:text-ink-primary"
                    >
                      {resource.licenceName}
                    </a>
                  ) : (
                    resource.licenceName
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-ink-muted">Rights basis</dt>
                <dd className="mt-0.5 text-ink-primary">{rightsBasisLabel(resource.rightsBasis)}</dd>
              </div>
              {resource.rightsNote && (
                <div className="sm:col-span-2">
                  <dt className="text-xs uppercase tracking-wide text-ink-muted">Rights note</dt>
                  <dd className="mt-0.5 whitespace-pre-line text-ink-secondary">{resource.rightsNote}</dd>
                </div>
              )}
            </dl>
          </section>

          {relatedPosts.length > 0 && (
            <section aria-labelledby="library-related-articles" className="mt-10">
              <h2 id="library-related-articles" className="text-lg font-bold tracking-tight">
                Related articles
              </h2>
              <ul className="mt-4 grid gap-4 sm:grid-cols-3">
                {relatedPosts.map((post) => (
                  <li key={post.id} className="overflow-hidden rounded-xl border border-white/10 bg-surface-raised">
                    <Link href={`/blog/${post.slug}`} className="block p-4">
                      {post.coverUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={post.coverUrl} alt={post.coverImageAlt ?? post.title} className="mb-3 h-28 w-full rounded-lg object-cover" />
                      )}
                      <span className="block text-sm font-semibold hover:text-ember-from">{post.title}</span>
                      {post.publishedAt && (
                        <span className="mt-1 block text-xs text-ink-muted"><time dateTime={post.publishedAt}>{formatBlogDate(post.publishedAt)}</time></span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {relatedCourses.length > 0 && (
            <section aria-labelledby="library-related-courses" className="mt-10">
              <h2
                id="library-related-courses"
                className="flex items-center gap-3 text-2xl font-extrabold tracking-tight"
              >
                <span aria-hidden="true" className="inline-block h-1 w-8 rounded bg-ember-from" />
                Related courses
              </h2>
              <ul className="mt-5 grid gap-5 min-[480px]:grid-cols-2 lg:grid-cols-3">
                {relatedCourses.map((course) => (
                  <li key={course.id}>
                    <CourseCard course={course} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {relatedTools.length > 0 && (
            <section aria-labelledby="library-related-tools" className="mt-10">
              <h2
                id="library-related-tools"
                className="flex items-center gap-3 text-2xl font-extrabold tracking-tight"
              >
                <span aria-hidden="true" className="inline-block h-1 w-8 rounded bg-ember-from" />
                Related free tools
              </h2>
              <ul className="mt-5 grid gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3">
                {relatedTools.map((tool) => (
                  <li key={tool.id}>
                    <Link
                      href={`/tools/${tool.slug}`}
                      className="flex h-full flex-col rounded-2xl border border-white/10 bg-surface-raised p-5 transition-colors hover:border-white/25"
                    >
                      <span className="text-base font-semibold text-ink-primary">{tool.name}</span>
                      <span className="mt-2 text-sm leading-relaxed text-ink-secondary">{tool.summary}</span>
                      <span className="mt-3 text-sm font-semibold text-violet-accent">Open tool →</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-2xl border border-white/10 bg-surface-raised/70 p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-ember-from">Free resource</p>
            <h2 className="mt-1 text-lg font-bold text-ink-primary">
              {resource.resourceType === 'external_link' ? 'Open this resource' : 'Download this resource'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              {resource.resourceType === 'external_link'
                ? 'The link opens on another site in a new tab. No account or email is needed.'
                : 'The file downloads through a private link that expires after 5 minutes. No account or email is needed.'}
            </p>
            {resource.resourceType !== 'external_link' && resource.fileName && (
              <p className="mt-3 break-words text-xs text-ink-muted">
                {resource.fileName}
                {fileSize ? ` · ${fileSize}` : ''}
              </p>
            )}
            <div className="mt-4 space-y-2">
              <ResourceAccess
                slug={resource.slug}
                resourceType={resource.resourceType}
                fileName={resource.fileName}
              />
              <CopyLibraryLink slug={resource.slug} />
            </div>
            <p className="mt-3 text-xs text-ink-muted">
              {resource.downloadCount}{' '}
              {resource.resourceType === 'external_link' ? 'open' : 'download'}
              {resource.downloadCount === 1 ? '' : 's'} so far.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-ink-muted">
              Every Library resource is free. SkillNation does not sell resources.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-surface-raised/70 p-5">
            <h2 className="text-base font-bold text-ink-primary">Found a rights or content problem?</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              Tell the support team. The resource slug is added to the contact form for you.
            </p>
            <Link
              href={`/contact?resource=${encodeURIComponent(resource.slug)}`}
              className="mt-3 inline-flex text-sm font-semibold text-violet-accent hover:underline"
            >
              Report a resource
            </Link>
          </div>

          {resource.tags.length > 0 && (
            <div className="rounded-2xl border border-white/10 bg-surface-raised/70 p-5">
              <h2 className="text-base font-bold text-ink-primary">Tags</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {resource.tags.map((tag) => (
                  <li key={tag.slug}>
                    <Link
                      href={`/library?tag=${tag.slug}`}
                      className="inline-flex rounded-full border border-white/15 px-3 py-1 text-xs text-ink-secondary hover:border-white/35 hover:text-ink-primary"
                    >
                      {tag.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
