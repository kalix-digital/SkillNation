import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BookmarkToggle } from '@/components/bookmarks/bookmark-toggle';
import { getSiteUrl } from '@/lib/site-url';
import { libraryEnabled } from '@/lib/settings';
import {
  findPublicBlogPost,
  formatBlogDate,
  listRelatedBlogCards,
  readingMinutes,
  signBlogCover,
} from '@/modules/blog';
import { listRelatedResourcesForBlog, signLibraryCover } from '@/modules/library';

/** Public blog post (P14-6, SN-FS-CH-001 F09/F13/F14, SN-UIS-001 §3.8). Dynamic DB content. */
export const dynamic = 'force-dynamic';

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const post = await findPublicBlogPost(slug).catch(() => null);
  if (!post) return { title: 'Post not found', robots: { index: false, follow: false } };

  const url = `${getSiteUrl()}/blog/${post.slug}`;
  const title = post.seoTitle ?? post.title;
  const description = post.seoDescription ?? post.excerpt;
  const cover = await signBlogCover(post.coverImagePath);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: 'article',
      publishedTime: post.publishedAt ?? undefined,
      authors: post.authorDisplayName ? [post.authorDisplayName] : undefined,
      images: cover
        ? [{ url: cover.startsWith('http') ? cover : `${getSiteUrl()}${cover}`, alt: post.coverImageAlt ?? post.title }]
        : undefined,
    },
  };
}

export default async function BlogPostPage({ params }: { params: Params }) {
  const { slug } = await params;
  const post = await findPublicBlogPost(slug);
  if (!post) notFound();

  const [coverUrl, relatedPosts, relatedResources] = await Promise.all([
    signBlogCover(post.coverImagePath),
    listRelatedBlogCards(post, 3).catch(() => []),
    (async () => {
      try {
        if (!(await libraryEnabled())) return [];
        const resources = await listRelatedResourcesForBlog(
          post.category?.slug ?? null,
          post.tags.map((tag) => tag.slug),
          4,
        );
        return Promise.all(
          resources.map(async (resource) => ({
            ...resource,
            coverUrl: resource.coverImagePath?.startsWith('/')
              ? resource.coverImagePath
              : await signLibraryCover(resource.coverImagePath),
          })),
        );
      } catch (error) {
        console.error('[blog] related library read failed:', error instanceof Error ? error.message : 'unknown error');
        return [];
      }
    })(),
  ]);

  const url = `${getSiteUrl()}/blog/${post.slug}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.excerpt,
    datePublished: post.publishedAt,
    dateModified: post.publishedAt,
    author: { '@type': 'Organization', name: post.authorDisplayName ?? 'SkillNation' },
    publisher: { '@type': 'Organization', name: 'SkillNation' },
    mainEntityOfPage: url,
    ...(coverUrl ? { image: coverUrl.startsWith('http') ? coverUrl : `${getSiteUrl()}${coverUrl}` } : {}),
  };

  return (
    <main className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav aria-label="Breadcrumb" className="text-sm text-ink-muted">
        <Link href="/blog" className="hover:text-ink-primary">Blog</Link>
        <span aria-hidden="true"> / </span>
        <span className="text-ink-secondary">{post.title}</span>
      </nav>

      <article className="mt-6">
        <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{post.title}</h1>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-ink-muted">
            {post.publishedAt && <time dateTime={post.publishedAt}>{formatBlogDate(post.publishedAt)}</time>}
            {post.authorDisplayName && <><span aria-hidden="true"> · </span>{post.authorDisplayName}</>}
            <span aria-hidden="true"> · </span>
            {readingMinutes(post.bodySections)} min read
          </p>
          <BookmarkToggle
            kind="article"
            targetId={post.slug}
            nextPath={`/blog/${post.slug}`}
            label="Save article"
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          {post.category && (
            <Link href={`/blog?category=${post.category.slug}`} className="rounded-full bg-violet-accent/15 px-2.5 py-1 text-violet-accent">
              {post.category.name}
            </Link>
          )}
          {post.tags.map((tag) => (
            <Link key={tag.slug} href={`/blog?tag=${tag.slug}`} className="rounded-full bg-surface-overlay px-2.5 py-1 text-ink-secondary">
              #{tag.name}
            </Link>
          ))}
        </div>

        {coverUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverUrl}
            alt={post.coverImageAlt ?? post.title}
            className="mt-6 h-auto w-full rounded-2xl border border-white/10 object-cover"
          />
        )}

        <p className="mt-6 text-base leading-relaxed text-ink-secondary">{post.excerpt}</p>

        {post.bodySections.map((section, index) => (
          <section key={section.heading ?? `section-${index}`} className="mt-8">
            {section.heading && <h2 className="text-lg font-bold tracking-tight text-ink-primary">{section.heading}</h2>}
            {section.paragraphs?.map((paragraph, pIndex) => (
              <p key={pIndex} className="mt-3 text-sm leading-relaxed text-ink-secondary">{paragraph}</p>
            ))}
            {section.bullets && section.bullets.length > 0 && (
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-secondary">
                {section.bullets.map((item, bIndex) => <li key={bIndex}>{item}</li>)}
              </ul>
            )}
          </section>
        ))}
      </article>

      {relatedResources.length > 0 && (
        <section aria-labelledby="related-resources" className="mt-12">
          <h2 id="related-resources" className="text-lg font-bold tracking-tight">Related resources</h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {relatedResources.map((resource) => (
              <li key={resource.id} className="flex gap-3 rounded-xl border border-white/10 bg-surface-raised p-4">
                {resource.coverUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={resource.coverUrl} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
                )}
                <div className="min-w-0">
                  <Link href={`/library/${resource.slug}`} className="text-sm font-semibold hover:text-ember-from">
                    {resource.title}
                  </Link>
                  <p className="mt-1 line-clamp-2 text-xs text-ink-secondary">{resource.summary}</p>
                  <p className="mt-1 text-xs text-ink-muted">{resource.category.name} · {resource.authorName}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <aside className="mt-12 rounded-2xl border border-white/10 bg-surface-raised p-6">
        <h2 className="text-lg font-bold tracking-tight">Learn the skill, not just the idea</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          Browse SkillNation courses and start with a course that ends in something you can show.
        </p>
        <Link href="/courses" className="btn-primary mt-4">Browse courses</Link>
      </aside>

      {relatedPosts.length > 0 && (
        <section aria-labelledby="more-posts" className="mt-12">
          <h2 id="more-posts" className="text-lg font-bold tracking-tight">Related posts</h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-3">
            {relatedPosts.map((item) => (
              <li key={item.id} className="overflow-hidden rounded-xl border border-white/10 bg-surface-raised">
                <Link href={`/blog/${item.slug}`} className="block">
                  {item.coverUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.coverUrl} alt={item.coverImageAlt ?? item.title} className="h-28 w-full object-cover" />
                  )}
                  <div className="p-4">
                    <p className="text-sm font-semibold hover:text-ember-from">{item.title}</p>
                    <p className="mt-1 text-xs text-ink-muted">
                      {item.publishedAt && <time dateTime={item.publishedAt}>{formatBlogDate(item.publishedAt)}</time>}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link href="/blog" className="mt-10 inline-flex items-center gap-2 text-sm font-semibold text-ember-from">
        <span aria-hidden="true">←</span> All posts
      </Link>
    </main>
  );
}
