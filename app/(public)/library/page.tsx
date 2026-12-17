import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSiteUrl } from '@/lib/site-url';
import { libraryEnabled } from '@/lib/settings';
import {
  getLibraryFacets,
  listPublicResources,
  parsePublicListInput,
  resourceTypeLabel,
  signLibraryCover,
  type ResourceSummary,
} from '@/modules/library';

/**
 * Public Knowledge Library hub (P14-5, SN-FS-LIB-001 F06, F17, F19, F20; SN-UIS-001 §3.7).
 *
 * Published resources only, with search, category/tag/type/academy filters, sort and pagination.
 * The page returns 404 while `feature_library` is false. Cards show real download counts and no
 * price or buy control.
 */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Knowledge Library',
  description:
    'Free SkillNation resources you can trust: guides, worksheets, documents and links with clear author, source, licence and rights information.',
  alternates: { canonical: `${getSiteUrl()}/library` },
  openGraph: {
    title: 'Knowledge Library · SkillNation',
    description:
      'Free guides, worksheets, documents and links with clear author, source, licence and rights information.',
    url: `${getSiteUrl()}/library`,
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
  return text ? `/library?${text}` : '/library';
}

async function coverMap(items: ResourceSummary[]): Promise<Record<string, string | null>> {
  const entries = await Promise.all(
    items.map(async (item) => {
      try {
        return [item.id, await signLibraryCover(item.coverImagePath)] as const;
      } catch {
        return [item.id, null] as const;
      }
    }),
  );
  return Object.fromEntries(entries);
}

export default async function LibraryPage({ searchParams }: { searchParams: SearchParams }) {
  if (!(await libraryEnabled())) notFound();

  const params = await searchParams;
  const raw = {
    search: first(params.q),
    category: first(params.category),
    tag: first(params.tag),
    type: first(params.type),
    academy: first(params.academy),
    sort: first(params.sort),
    page: first(params.page),
  };
  const parsed = parsePublicListInput(raw);
  const queryError = parsed.ok ? null : parsed.message;
  const query = parsed.ok ? parsed.query : { page: 1, pageSize: 12, sort: 'newest' as const };

  let result = { items: [] as ResourceSummary[], total: 0, page: 1, pageSize: 12, hasMore: false };
  let facets = { categories: [], tags: [], academies: [] } as Awaited<ReturnType<typeof getLibraryFacets>>;
  try {
    [result, facets] = await Promise.all([listPublicResources(query), getLibraryFacets()]);
  } catch (error) {
    console.error('[library] hub read failed:', error instanceof Error ? error.message : 'unknown error');
    throw error;
  }
  const covers = await coverMap(result.items);

  const activeFilters = Boolean(raw.search || raw.category || raw.tag || raw.type || raw.academy);
  const pageCount = Math.max(1, Math.ceil(result.total / result.pageSize));
  const page = result.page;
  const from = result.total === 0 ? 0 : (page - 1) * result.pageSize + 1;
  const to = Math.min(result.total, page * result.pageSize);
  const preserved: Record<string, string> = {
    q: raw.search,
    category: raw.category,
    tag: raw.tag,
    type: raw.type,
    academy: raw.academy,
    sort: raw.sort,
  };

  return (
    <main>
      <section className="relative overflow-hidden border-b border-white/5 bg-[radial-gradient(120%_120%_at_85%_0%,rgba(124,58,237,0.22)_0%,rgba(10,10,15,0)_55%)]">
        <div className="mx-auto max-w-page px-5 pb-10 pt-8 sm:px-8 lg:pb-12">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
            <Link href="/" className="hover:text-ink-primary">
              Home
            </Link>
            <span aria-hidden="true" className="text-ink-muted">
              ›
            </span>
            <span className="text-ink-primary">Knowledge Library</span>
          </nav>

          <h1 className="mt-4 max-w-3xl text-[2.5rem] font-extrabold leading-[1.03] tracking-[-0.03em] sm:text-6xl lg:text-[4rem]">
            Knowledge{' '}
            <span className="bg-headline-accent bg-clip-text text-transparent">Library</span>
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">
            Free resources with clear author, source, licence and rights details. Browse guides,
            worksheets, documents and trusted links. No account is needed.
          </p>
          {result.total > 0 && (
            <p className="mt-5 text-sm text-ink-secondary">
              {result.total} published {result.total === 1 ? 'resource' : 'resources'} available.
            </p>
          )}
        </div>
      </section>

      <section aria-labelledby="library-list" className="mx-auto max-w-page px-5 py-9 sm:px-8">
        <h2
          id="library-list"
          className="flex items-center gap-3 text-2xl font-extrabold tracking-tight sm:text-3xl"
        >
          <span aria-hidden="true" className="inline-block h-1 w-8 rounded bg-ember-from" />
          Browse Resources
        </h2>

        <form
          method="get"
          action="/library"
          className="mt-6 grid gap-3 rounded-2xl border border-white/10 bg-surface-raised/60 p-4 sm:grid-cols-2 lg:grid-cols-6"
        >
          <label className="text-xs text-ink-secondary sm:col-span-2 lg:col-span-2">
            Search
            <input
              type="search"
              name="q"
              defaultValue={raw.search}
              maxLength={100}
              placeholder="Title, summary, author or tag"
              className="mt-1 w-full rounded-xl border border-white/10 bg-surface-overlay/70 px-3 py-2 text-sm text-ink-primary placeholder:text-ink-muted"
            />
          </label>
          <label className="text-xs text-ink-secondary">
            Category
            <select
              name="category"
              defaultValue={raw.category}
              className="mt-1 w-full rounded-xl border border-white/10 bg-surface-overlay/70 px-3 py-2 text-sm text-ink-primary"
            >
              <option value="">All categories</option>
              {facets.categories.map((category) => (
                <option key={category.id} value={category.slug}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-ink-secondary">
            Tag
            <select
              name="tag"
              defaultValue={raw.tag}
              className="mt-1 w-full rounded-xl border border-white/10 bg-surface-overlay/70 px-3 py-2 text-sm text-ink-primary"
            >
              <option value="">All tags</option>
              {facets.tags.map((tag) => (
                <option key={tag.id} value={tag.slug}>
                  {tag.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-ink-secondary">
            Type
            <select
              name="type"
              defaultValue={raw.type}
              className="mt-1 w-full rounded-xl border border-white/10 bg-surface-overlay/70 px-3 py-2 text-sm text-ink-primary"
            >
              <option value="">All types</option>
              {['pdf', 'document', 'worksheet', 'guide', 'external_link'].map((type) => (
                <option key={type} value={type}>
                  {resourceTypeLabel(type)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-ink-secondary">
            Academy
            <select
              name="academy"
              defaultValue={raw.academy}
              className="mt-1 w-full rounded-xl border border-white/10 bg-surface-overlay/70 px-3 py-2 text-sm text-ink-primary"
            >
              <option value="">All academies</option>
              {facets.academies.map((academy) => (
                <option key={academy.id} value={academy.slug}>
                  {academy.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-ink-secondary">
            Sort
            <select
              name="sort"
              defaultValue={raw.sort}
              className="mt-1 w-full rounded-xl border border-white/10 bg-surface-overlay/70 px-3 py-2 text-sm text-ink-primary"
            >
              <option value="newest">Newest</option>
              <option value="downloads">Most downloaded</option>
            </select>
          </label>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-6">
            <button type="submit" className="btn-primary !px-5 !py-2 text-xs">
              Apply filters
            </button>
            {activeFilters && (
              <Link href="/library" className="btn-ghost !px-4 !py-2 text-xs">
                Clear filters
              </Link>
            )}
          </div>
        </form>

        {queryError && (
          <p role="alert" className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
            {queryError}
          </p>
        )}

        {result.total === 0 ? (
          <div className="mt-8 rounded-2xl border border-white/10 bg-surface-raised/60 p-8 text-center">
            {activeFilters ? (
              <>
                <p className="text-base font-semibold">No resources match these filters</p>
                <p className="mt-2 text-sm text-ink-secondary">
                  Try a different word or clear the filters.
                </p>
                <Link href="/library" className="btn-primary mt-4 !px-5 !py-2 text-xs">
                  Clear filters
                </Link>
              </>
            ) : (
              <>
                <p className="text-base font-semibold">No resources published yet</p>
                <p className="mt-2 text-sm text-ink-secondary">
                  Published free resources will appear here. Nothing is shown until a resource passes
                  the rights check.
                </p>
              </>
            )}
          </div>
        ) : (
          <>
            <p className="mt-6 text-sm text-ink-secondary">
              Showing {from}–{to} of {result.total} {result.total === 1 ? 'resource' : 'resources'}.
            </p>
            <ul className="mt-4 grid gap-5 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {result.items.map((resource) => {
                const cover = covers[resource.id];
                return (
                  <li key={resource.id} className="flex">
                    <article className="flex w-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface-raised">
                      {cover && (
                        <Link href={`/library/${resource.slug}`} className="block">
                          {/* Supabase returns a short-lived signed URL, so a plain img is used. */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={cover}
                            alt=""
                            className="h-40 w-full object-cover"
                          />
                        </Link>
                      )}
                      <div className="flex flex-1 flex-col p-5">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wide">
                          <span className="rounded-full bg-violet-accent/20 px-2.5 py-1 text-violet-accent">
                            {resourceTypeLabel(resource.resourceType)}
                          </span>
                          <span className="text-ink-muted">{resource.category.name}</span>
                        </div>
                        <h3 className="mt-3 text-base font-semibold leading-snug text-ink-primary">
                          <Link href={`/library/${resource.slug}`} className="hover:text-ember-from">
                            {resource.title}
                          </Link>
                        </h3>
                        <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-secondary">
                          {resource.summary}
                        </p>
                        {resource.tags.length > 0 && (
                          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Tags">
                            {resource.tags.map((tag) => (
                              <li
                                key={tag.slug}
                                className="rounded-full border border-white/10 px-2 py-0.5 text-[11px] text-ink-muted"
                              >
                                {tag.name}
                              </li>
                            ))}
                          </ul>
                        )}
                        <p className="mt-4 text-xs text-ink-muted">
                          By {resource.authorName}
                          <span aria-hidden="true"> · </span>
                          {resource.downloadCount}{' '}
                          {resource.resourceType === 'external_link' ? 'open' : 'download'}
                          {resource.downloadCount === 1 ? '' : 's'}
                        </p>
                        <Link
                          href={`/library/${resource.slug}`}
                          className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-ember-from"
                        >
                          View resource
                          <span aria-hidden="true">→</span>
                          <span className="sr-only">: {resource.title}</span>
                        </Link>
                      </div>
                    </article>
                  </li>
                );
              })}
            </ul>

            {pageCount > 1 && (
              <nav aria-label="Library pages" className="mt-8 flex flex-wrap items-center justify-between gap-3">
                <div>
                  {page > 1 && (
                    <Link
                      href={hrefWith(preserved, { page: String(page - 1) })}
                      className="btn-ghost !px-4 !py-2 text-xs"
                    >
                      ← Previous
                    </Link>
                  )}
                </div>
                <p className="text-sm text-ink-secondary">
                  Page {page} of {pageCount}
                </p>
                <div>
                  {result.hasMore && (
                    <Link
                      href={hrefWith(preserved, { page: String(page + 1) })}
                      className="btn-ghost !px-4 !py-2 text-xs"
                    >
                      Next →
                    </Link>
                  )}
                </div>
              </nav>
            )}
          </>
        )}
      </section>
    </main>
  );
}
