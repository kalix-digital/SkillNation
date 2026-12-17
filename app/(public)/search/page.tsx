import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { getSiteUrl } from '@/lib/site-url';
import { consumeRateLimit, limitBucket, SEARCH_RULE } from '@/lib/rate-limit';
import { listCategories, type Category } from '@/modules/catalogue';
import { runUnifiedSearch, type SearchType } from '@/modules/search';
import { formatBlogDate } from '@/modules/blog';

/** Unified search (P14-6, SN-FS-CH-001 §5.2, SN-UIS-001 §3.9). No query is stored. */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Search',
  description: 'Search published courses, free tools, Knowledge Library resources and articles on SkillNation.',
  alternates: { canonical: `${getSiteUrl()}/search` },
  openGraph: {
    title: 'Search · SkillNation',
    description: 'Search courses, free tools, Library resources and articles.',
    url: `${getSiteUrl()}/search`,
    type: 'website',
  },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

function searchHref(q: string, type: SearchType, page = 1): string {
  const query = new URLSearchParams();
  if (q) query.set('q', q);
  if (type !== 'all') query.set('type', type);
  if (page > 1) query.set('page', String(page));
  const text = query.toString();
  return text ? `/search?${text}` : '/search';
}

const TABS: { type: SearchType; label: string }[] = [
  { type: 'all', label: 'All' },
  { type: 'courses', label: 'Courses' },
  { type: 'tools', label: 'Tools' },
  { type: 'library', label: 'Library' },
  { type: 'articles', label: 'Articles' },
];

function ResultRow({
  href,
  title,
  summary,
  meta,
}: {
  href: string;
  title: string;
  summary: string;
  meta: string;
}) {
  return (
    <li className="rounded-xl border border-white/10 bg-surface-raised p-4">
      <Link href={href} className="text-sm font-semibold text-ink-primary hover:text-ember-from">
        {title}
      </Link>
      <p className="mt-1 line-clamp-2 text-sm text-ink-secondary">{summary}</p>
      <p className="mt-2 text-xs text-ink-muted">{meta}</p>
    </li>
  );
}

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const rawQ = first(params.q);
  const rawType = first(params.type) || 'all';
  const rawPage = first(params.page);

  const requestHeaders = await headers();
  const forwarded = requestHeaders.get('x-forwarded-for');
  const address = forwarded?.split(',')[0]?.trim() || requestHeaders.get('x-real-ip')?.trim() || 'unknown';
  const limit = await consumeRateLimit(limitBucket('unified-search', address), SEARCH_RULE);

  if (!limit.allowed) {
    return (
      <main className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
        <h1 className="text-3xl font-extrabold tracking-tight">Search</h1>
        <div className="mt-6 rounded-2xl border border-white/10 bg-surface-raised p-6">
          <p className="text-sm text-ink-secondary">
            Too many searches. Please wait about {Math.ceil(limit.retryAfterSeconds / 60)} minute(s) and try again.
          </p>
        </div>
      </main>
    );
  }

  const outcome = await runUnifiedSearch({ q: rawQ, type: rawType, page: rawPage });
  const validationError = outcome.ok ? null : outcome.message;
  const data = outcome.ok ? outcome.value : null;

  let shortcuts: Category[] = [];
  if (data && data.q.length < 2) {
    try {
      shortcuts = (await listCategories()).slice(0, 8);
    } catch (error) {
      console.error('[search] category shortcuts read failed:', error instanceof Error ? error.message : 'unknown error');
    }
  }

  const siteUrl = getSiteUrl();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'SkillNation',
    url: siteUrl,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${siteUrl}/search?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };

  return (
    <main className="mx-auto max-w-page px-5 py-12 sm:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <p className="text-xs font-semibold uppercase tracking-wide text-ember-from">Unified search</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Search SkillNation</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        Find published courses, active tools, Library resources and articles.
      </p>

      <form method="get" action="/search" role="search" className="mt-6 flex max-w-3xl flex-col gap-3 sm:flex-row">
        <label htmlFor="search-q" className="sr-only">Search term</label>
        <input
          id="search-q"
          type="search"
          name="q"
          defaultValue={rawQ}
          minLength={2}
          maxLength={100}
          placeholder="Search courses, tools, resources and articles"
          className="w-full rounded-full border border-white/15 bg-surface-overlay px-5 py-3 text-sm text-ink-primary placeholder:text-ink-muted focus:border-violet-accent focus:outline-none"
        />
        <button type="submit" className="btn-primary">Search</button>
      </form>
      {validationError && <p className="mt-3 text-sm text-red-300">{validationError}</p>}

      {data && (
        <>
          <nav aria-label="Search types" className="mt-6 flex flex-wrap gap-2">
            {TABS.map((tab) => {
              const count =
                tab.type === 'all'
                  ? data.counts.courses + data.counts.tools + data.counts.library + data.counts.articles
                  : data.counts[tab.type];
              const live =
                tab.type === 'tools' ? data.live.tools : tab.type === 'library' ? data.live.library : true;
              if (!live) return null;
              const active = data.type === tab.type;
              return (
                <Link
                  key={tab.type}
                  href={searchHref(data.q, tab.type)}
                  aria-current={active ? 'page' : undefined}
                  className={`rounded-full px-4 py-2 text-sm font-medium ${
                    active ? 'bg-violet-accent/20 text-violet-accent' : 'border border-white/15 text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {tab.label} <span className="text-xs opacity-80">({count})</span>
                </Link>
              );
            })}
          </nav>

          {data.q.length < 2 ? (
            <section className="mt-8 rounded-2xl border border-white/10 bg-surface-raised p-6">
              <h2 className="text-lg font-bold">What do you want to learn?</h2>
              <p className="mt-2 text-sm text-ink-secondary">
                Type at least 2 characters to search across the site, or start from a live section.
              </p>
              <ul className="mt-5 flex flex-wrap gap-2">
                {shortcuts.map((category) => (
                  <li key={category.id}>
                    <Link href={`/courses?category=${category.slug}`} className="rounded-full bg-surface-overlay px-3 py-1.5 text-sm text-ink-secondary hover:text-ink-primary">
                      {category.name}
                    </Link>
                  </li>
                ))}
                {data.live.tools && (
                  <li><Link href="/tools" className="rounded-full bg-surface-overlay px-3 py-1.5 text-sm text-ink-secondary hover:text-ink-primary">Free tools</Link></li>
                )}
                {data.live.library && (
                  <li><Link href="/library" className="rounded-full bg-surface-overlay px-3 py-1.5 text-sm text-ink-secondary hover:text-ink-primary">Knowledge Library</Link></li>
                )}
                <li><Link href="/blog" className="rounded-full bg-surface-overlay px-3 py-1.5 text-sm text-ink-secondary hover:text-ink-primary">Blog</Link></li>
              </ul>
            </section>
          ) : data.type === 'all' ? (
            <div className="mt-8 space-y-8">
              {data.counts.courses + data.counts.tools + data.counts.library + data.counts.articles === 0 && (
                <div className="rounded-2xl border border-white/10 bg-surface-raised p-6">
                  <h2 className="text-lg font-bold">No matches for “{data.q}”</h2>
                  <p className="mt-2 text-sm text-ink-secondary">
                    Try another word, or browse <Link href="/courses" className="text-ember-from">courses</Link>,{' '}
                    <Link href="/blog" className="text-ember-from">articles</Link>
                    {data.live.tools && <> and <Link href="/tools" className="text-ember-from">free tools</Link></>}.
                  </p>
                </div>
              )}

              {data.courses.length > 0 && (
                <section aria-labelledby="search-courses">
                  <div className="flex items-end justify-between gap-3">
                    <h2 id="search-courses" className="text-xl font-bold">Courses <span className="text-sm font-normal text-ink-muted">({data.counts.courses})</span></h2>
                    <Link href={searchHref(data.q, 'courses')} className="text-sm font-semibold text-ember-from">View all</Link>
                  </div>
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {data.courses.map((item) => (
                      <ResultRow
                        key={`course-${item.slug}`}
                        href={`/courses/${item.slug}`}
                        title={item.title}
                        summary={item.summary ?? 'Published course'}
                        meta={`Course · ${item.categoryName ?? ''} · ${item.accessType === 'paid' ? 'Paid' : item.accessType === 'free_referral' ? 'Referral access' : 'Free'}`}
                      />
                    ))}
                  </ul>
                </section>
              )}

              {data.tools.length > 0 && (
                <section aria-labelledby="search-tools">
                  <div className="flex items-end justify-between gap-3">
                    <h2 id="search-tools" className="text-xl font-bold">Free tools <span className="text-sm font-normal text-ink-muted">({data.counts.tools})</span></h2>
                    <Link href={searchHref(data.q, 'tools')} className="text-sm font-semibold text-ember-from">View all</Link>
                  </div>
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {data.tools.map((item) => (
                      <ResultRow key={`tool-${item.slug}`} href={`/tools/${item.slug}`} title={item.title} summary={item.summary} meta={`Tool · ${item.category}`} />
                    ))}
                  </ul>
                </section>
              )}

              {data.library.length > 0 && (
                <section aria-labelledby="search-library">
                  <div className="flex items-end justify-between gap-3">
                    <h2 id="search-library" className="text-xl font-bold">Library <span className="text-sm font-normal text-ink-muted">({data.counts.library})</span></h2>
                    <Link href={searchHref(data.q, 'library')} className="text-sm font-semibold text-ember-from">View all</Link>
                  </div>
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {data.library.map((item) => (
                      <ResultRow key={`library-${item.slug}`} href={`/library/${item.slug}`} title={item.title} summary={item.summary} meta={`${item.resourceType} · ${item.authorName}`} />
                    ))}
                  </ul>
                </section>
              )}

              {data.articles.length > 0 && (
                <section aria-labelledby="search-articles">
                  <div className="flex items-end justify-between gap-3">
                    <h2 id="search-articles" className="text-xl font-bold">Articles <span className="text-sm font-normal text-ink-muted">({data.counts.articles})</span></h2>
                    <Link href={searchHref(data.q, 'articles')} className="text-sm font-semibold text-ember-from">View all</Link>
                  </div>
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {data.articles.map((item) => (
                      <ResultRow key={`article-${item.slug}`} href={`/blog/${item.slug}`} title={item.title} summary={item.summary} meta={`Article${item.publishedAt ? ` · ${formatBlogDate(item.publishedAt)}` : ''}`} />
                    ))}
                  </ul>
                </section>
              )}
            </div>
          ) : (
            (() => {
              const rows =
                data.type === 'courses'
                  ? data.courses.map((item) => ({ key: `course-${item.slug}`, href: `/courses/${item.slug}`, title: item.title, summary: item.summary ?? 'Published course', meta: `Course · ${item.categoryName ?? ''} · ${item.accessType === 'paid' ? 'Paid' : 'Free'}` }))
                  : data.type === 'tools'
                    ? data.tools.map((item) => ({ key: `tool-${item.slug}`, href: `/tools/${item.slug}`, title: item.title, summary: item.summary, meta: `Tool · ${item.category}` }))
                    : data.type === 'library'
                      ? data.library.map((item) => ({ key: `library-${item.slug}`, href: `/library/${item.slug}`, title: item.title, summary: item.summary, meta: `${item.resourceType} · ${item.authorName}` }))
                      : data.articles.map((item) => ({ key: `article-${item.slug}`, href: `/blog/${item.slug}`, title: item.title, summary: item.summary, meta: `Article${item.publishedAt ? ` · ${formatBlogDate(item.publishedAt)}` : ''}` }));
              const count = data.counts[data.type];
              return (
                <section className="mt-8">
                  <h2 className="text-xl font-bold">
                    {count} {count === 1 ? 'result' : 'results'} for “{data.q}”
                  </h2>
                  {rows.length === 0 ? (
                    <div className="mt-4 rounded-2xl border border-white/10 bg-surface-raised p-6">
                      <p className="text-sm text-ink-secondary">No matches for “{data.q}”. Try a shorter term or another type.</p>
                    </div>
                  ) : (
                    <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                      {rows.map((row) => <ResultRow key={row.key} href={row.href} title={row.title} summary={row.summary} meta={row.meta} />)}
                    </ul>
                  )}
                  {data.hasMore && (
                    <div className="mt-6 flex justify-center">
                      <Link href={searchHref(data.q, data.type, data.page + 1)} className="btn-ghost">Next page</Link>
                    </div>
                  )}
                </section>
              );
            })()
          )}
        </>
      )}
    </main>
  );
}
