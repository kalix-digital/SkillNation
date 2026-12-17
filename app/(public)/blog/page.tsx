import type { Metadata } from 'next';
import Link from 'next/link';
import { getSiteUrl } from '@/lib/site-url';
import { getLibraryFacets } from '@/modules/library';
import {
  formatBlogDate,
  listPublicBlogPosts,
  parsePublicBlogInput,
  readingMinutes,
  withCoverUrls,
  type BlogCard,
} from '@/modules/blog';

/** Public blog index (P14-6, SN-FS-CH-001 F08, SN-UIS-001 §3.8). Published posts only. */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Blog',
  description:
    'Study guides, career advice and notes on online learning from SkillNation. Practical articles you can use this week.',
  alternates: { canonical: `${getSiteUrl()}/blog` },
  openGraph: {
    title: 'SkillNation Blog',
    description: 'Study guides, career advice and notes on online learning from SkillNation.',
    url: `${getSiteUrl()}/blog`,
    type: 'website',
  },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

function hrefWith(params: Record<string, string>, overrides: Record<string, string>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...params, ...overrides })) {
    if (value !== '') query.set(key, value);
  }
  const text = query.toString();
  return text ? `/blog?${text}` : '/blog';
}

function Cover({ post, className }: { post: BlogCard; className: string }) {
  if (!post.coverUrl) {
    return (
      <div className={`flex items-center justify-center bg-surface-overlay text-xs text-ink-muted ${className}`}>
        No cover image
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={post.coverUrl} alt={post.coverImageAlt ?? post.title} className={className} loading="lazy" />
  );
}

function PostMeta({ post }: { post: BlogCard }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
      {post.publishedAt && <time dateTime={post.publishedAt}>{formatBlogDate(post.publishedAt)}</time>}
      {post.authorDisplayName && (
        <>
          <span aria-hidden="true">·</span>
          <span>{post.authorDisplayName}</span>
        </>
      )}
      <span aria-hidden="true">·</span>
      <span>{readingMinutes([{ paragraphs: [post.excerpt] }])} min read</span>
    </p>
  );
}

export default async function BlogIndexPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const raw = {
    q: first(params.q),
    category: first(params.category),
    tag: first(params.tag),
    page: first(params.page),
  };
  const parsed = parsePublicBlogInput(raw);
  const queryError = parsed.ok ? null : parsed.message;
  const query = parsed.ok ? parsed.query : { search: null, category: null, tag: null, page: 1, pageSize: 9 };

  let result = { items: [] as Awaited<ReturnType<typeof listPublicBlogPosts>>['items'], total: 0, page: 1, pageSize: 9, hasMore: false };
  let facets = { categories: [], tags: [], academies: [] } as Awaited<ReturnType<typeof getLibraryFacets>>;
  try {
    [result, facets] = await Promise.all([listPublicBlogPosts(query), getLibraryFacets()]);
  } catch (error) {
    console.error('[blog] index read failed:', error instanceof Error ? error.message : 'unknown error');
    throw error;
  }
  const cards = await withCoverUrls(result.items);
  const filtered = Boolean(raw.q || raw.category || raw.tag);
  const featured = !filtered && result.page === 1 ? cards[0] : null;
  const rest = featured ? cards.slice(1) : cards;
  const pageCount = Math.max(1, Math.ceil(result.total / result.pageSize));
  const preserved: Record<string, string> = { q: raw.q, category: raw.category, tag: raw.tag };

  return (
    <main className="mx-auto max-w-page px-5 py-12 sm:px-8">
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ember-from">
        <span aria-hidden="true" className="inline-block h-0.5 w-6 rounded bg-ember-from" />
        Insights
      </p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Educational Insights</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-secondary">
        Guides for learning well and building a career. Every article is free to read.
      </p>

      <form method="get" action="/blog" className="mt-6 grid gap-3 rounded-2xl border border-white/10 bg-surface-raised/60 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs text-ink-secondary lg:col-span-2">
          Search
          <input
            type="search"
            name="q"
            defaultValue={raw.q}
            maxLength={100}
            placeholder="Title or summary"
            className="mt-1 w-full rounded-xl border border-white/10 bg-surface-overlay/70 px-3 py-2 text-sm text-ink-primary placeholder:text-ink-muted"
          />
        </label>
        <label className="text-xs text-ink-secondary">
          Category
          <select name="category" defaultValue={raw.category} className="mt-1 w-full rounded-xl border border-white/10 bg-surface-overlay/70 px-3 py-2 text-sm text-ink-primary">
            <option value="">All categories</option>
            {facets.categories.map((category) => (
              <option key={category.slug} value={category.slug}>{category.name}</option>
            ))}
          </select>
        </label>
        <label className="text-xs text-ink-secondary">
          Tag
          <select name="tag" defaultValue={raw.tag} className="mt-1 w-full rounded-xl border border-white/10 bg-surface-overlay/70 px-3 py-2 text-sm text-ink-primary">
            <option value="">All tags</option>
            {facets.tags.map((tag) => (
              <option key={tag.slug} value={tag.slug}>{tag.name}</option>
            ))}
          </select>
        </label>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
          <button type="submit" className="btn-primary">Apply filters</button>
          {filtered && <Link href="/blog" className="btn-ghost">Clear</Link>}
        </div>
      </form>
      {queryError && <p className="mt-3 text-sm text-red-300">{queryError}</p>}

      {result.total === 0 ? (
        <div className="mt-10 rounded-2xl border border-white/10 bg-surface-raised p-8 text-center">
          <h2 className="text-lg font-bold">{filtered ? 'No posts match those filters' : 'No posts published yet'}</h2>
          <p className="mt-2 text-sm text-ink-secondary">
            {filtered ? 'Try a different search or clear the filters.' : 'New guides will appear here when they are published.'}
          </p>
          {filtered && <Link href="/blog" className="btn-primary mt-4 inline-flex">View all posts</Link>}
        </div>
      ) : (
        <>
          {featured && (
            <article className="mt-8 grid overflow-hidden rounded-2xl border border-white/10 bg-surface-raised lg:grid-cols-2">
              <Link href={`/blog/${featured.slug}`} className="block">
                <Cover post={featured} className="h-56 w-full object-cover lg:h-full" />
              </Link>
              <div className="flex flex-col p-6">
                <p className="text-xs font-semibold uppercase tracking-wide text-ember-from">Latest post</p>
                <h2 className="mt-2 text-2xl font-extrabold leading-snug tracking-tight">
                  <Link href={`/blog/${featured.slug}`} className="hover:text-ember-from">{featured.title}</Link>
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-ink-secondary">{featured.excerpt}</p>
                <div className="mt-4">
                  {featured.category && <span className="mr-2 rounded-full bg-violet-accent/15 px-2.5 py-1 text-xs text-violet-accent">{featured.category.name}</span>}
                  {featured.tags.map((tag) => <span key={tag.slug} className="mr-2 rounded-full bg-surface-overlay px-2.5 py-1 text-xs text-ink-secondary">#{tag.name}</span>)}
                </div>
                <div className="mt-4">
                  <p className="text-xs text-ink-muted">
                    {featured.publishedAt && <time dateTime={featured.publishedAt}>{formatBlogDate(featured.publishedAt)}</time>}
                    {featured.authorDisplayName && <span> · {featured.authorDisplayName}</span>}
                  </p>
                </div>
                <Link href={`/blog/${featured.slug}`} className="btn-primary mt-5 self-start">Read post</Link>
              </div>
            </article>
          )}

          {rest.length > 0 && (
            <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((post) => (
                <li key={post.id} className="flex">
                  <article className="flex w-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface-raised">
                    <Link href={`/blog/${post.slug}`} className="block">
                      <Cover post={post} className="h-44 w-full object-cover" />
                    </Link>
                    <div className="flex flex-1 flex-col p-5">
                      <PostMeta post={post} />
                      <h2 className="mt-2 text-base font-semibold leading-snug text-ink-primary">
                        <Link href={`/blog/${post.slug}`} className="hover:text-ember-from">{post.title}</Link>
                      </h2>
                      <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-secondary">{post.excerpt}</p>
                      <div className="mt-3 flex flex-wrap gap-2 text-xs text-ink-muted">
                        {post.category && <span className="rounded-full bg-violet-accent/15 px-2.5 py-1 text-violet-accent">{post.category.name}</span>}
                        {post.tags.map((tag) => <span key={tag.slug} className="rounded-full bg-surface-overlay px-2.5 py-1">#{tag.name}</span>)}
                      </div>
                      <Link href={`/blog/${post.slug}`} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-ember-from">
                        Read post <span aria-hidden="true">→</span>
                        <span className="sr-only">: {post.title}</span>
                      </Link>
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {pageCount > 1 && (
        <nav aria-label="Pagination" className="mt-10 flex flex-wrap items-center justify-between gap-3 text-sm">
          {result.page > 1 ? (
            <Link href={hrefWith(preserved, { page: String(result.page - 1) })} className="btn-ghost">Previous</Link>
          ) : <span />}
          <span className="text-ink-muted">Page {result.page} of {pageCount}</span>
          {result.page < pageCount ? (
            <Link href={hrefWith(preserved, { page: String(result.page + 1) })} className="btn-ghost">Next</Link>
          ) : <span />}
        </nav>
      )}
    </main>
  );
}
