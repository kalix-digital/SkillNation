import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { OPPORTUNITY_TYPES, OPPORTUNITY_TYPE_LABELS } from '@/lib/opportunity/options';
import { opportunitiesEnabled } from '@/lib/settings';
import { listOpportunities } from '@/modules/opportunity';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Opportunities',
  description:
    'SkillNation Opportunities: staff-verified jobs, internships, scholarships, grants and other listings for learners.',
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string {
  return typeof value === 'string' ? value : '';
}

function day(iso: string | null): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(iso),
  );
}

/**
 * `/opportunities` (SN-FS-OPP-001 §4, §9, SN-UIS-001 §3.12). Published, unexpired listings
 * newest first with filters for category, type, remote and closing-soon, real counts, an honest
 * empty state and the trust notice. No promoted, sponsored or recommended slots.
 */
export default async function OpportunitiesPage({ searchParams }: { searchParams: SearchParams }) {
  if (!(await opportunitiesEnabled())) notFound();

  const params = await searchParams;
  const category = first(params.category) || null;
  const type = first(params.type) || null;
  const remoteParam = first(params.remote);
  const remote = remoteParam === 'true' ? true : remoteParam === 'false' ? false : null;
  const closingSoon = first(params.closingSoon) === 'true';
  const cursor = first(params.cursor) || null;

  const result = await listOpportunities({ category, type, remote, closingSoon, cursor });
  const categories = result.ok ? result.value.categories : [];
  const listings = result.ok ? result.value.listings : [];
  const counts = result.ok ? result.value.counts : { published: 0, closingSoon: 0, remote: 0 };
  const nextCursor = result.ok ? result.value.nextCursor : null;

  const query = (extra: Record<string, string> = {}): string => {
    const qs = new URLSearchParams();
    const merged: Record<string, string> = {
      ...(category ? { category } : {}),
      ...(type ? { type } : {}),
      ...(remote !== null ? { remote: String(remote) } : {}),
      ...(closingSoon ? { closingSoon: 'true' } : {}),
      ...extra,
    };
    for (const [key, value] of Object.entries(merged)) qs.set(key, value);
    const text = qs.toString();
    return text ? `/opportunities?${text}` : '/opportunities';
  };

  const activeCategory = categories.find((item) => item.slug === category) ?? null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-accent">SkillNation Opportunities</p>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">
        Verified opportunities for learners
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-secondary">
        Every listing is checked by the SkillNation team before it is published. SkillNation is not the employer
        and does not receive payment for any listing. Never pay a fee to apply. Check the organisation and its
        terms yourself.
      </p>

      <p className="mt-3 text-xs text-ink-secondary" role="status">
        {counts.published} {counts.published === 1 ? 'open listing' : 'open listings'} · {counts.remote} remote ·{' '}
        {counts.closingSoon} closing in 14 days
      </p>

      <form method="get" action="/opportunities" className="mt-5 grid gap-3 rounded-xl border border-surface-line/60 bg-surface-raised p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-xs font-semibold text-ink-secondary">
          Category
          <select name="category" defaultValue={category ?? ''} className="mt-1 w-full rounded border border-line-strong bg-surface-raised px-2 py-1.5 text-sm">
            <option value="">All categories</option>
            {categories.map((item) => (
              <option key={item.id} value={item.slug}>{item.name}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold text-ink-secondary">
          Type
          <select name="type" defaultValue={type ?? ''} className="mt-1 w-full rounded border border-line-strong bg-surface-raised px-2 py-1.5 text-sm">
            <option value="">All types</option>
            {OPPORTUNITY_TYPES.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold text-ink-secondary">
          Remote
          <select name="remote" defaultValue={remote === null ? '' : String(remote)} className="mt-1 w-full rounded border border-line-strong bg-surface-raised px-2 py-1.5 text-sm">
            <option value="">Any</option>
            <option value="true">Remote only</option>
            <option value="false">On site only</option>
          </select>
        </label>
        <label className="flex items-end gap-2 pb-2 text-xs font-semibold text-ink-secondary">
          <input type="checkbox" name="closingSoon" value="true" defaultChecked={closingSoon} />
          Closing in 14 days
        </label>
        <div className="flex items-end gap-2 pb-0.5">
          <button type="submit" className="rounded-full border border-violet-accent bg-violet-accent/15 px-4 py-1.5 text-xs font-semibold text-ink-primary">
            Apply filters
          </button>
          <Link href="/opportunities" className="rounded-full border border-line-strong px-3 py-1.5 text-xs font-semibold text-ink-secondary hover:text-ink-primary">
            Clear
          </Link>
        </div>
      </form>

      {!result.ok && (
        <p role="alert" className="mt-6 rounded-lg border border-ember-from/60 bg-surface-raised px-3 py-2 text-sm">
          The listings could not be read right now. Please try again shortly.
        </p>
      )}

      {result.ok && listings.length === 0 && (
        <div className="mt-8 rounded-xl border border-surface-line/60 bg-surface-raised p-5 text-sm text-ink-secondary">
          <p className="font-semibold text-ink-primary">
            {activeCategory || type || remote !== null || closingSoon ? 'No listings match these filters' : 'No open listings right now'}
          </p>
          <p className="mt-1">
            Listings are added by the SkillNation team after verification. Clear the filters or check again later.
          </p>
        </div>
      )}

      <ul className="mt-6 space-y-3">
        {listings.map((listing) => (
          <li key={listing.id} className="rounded-xl border border-surface-line/60 bg-surface-raised p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-violet-accent">
              {listing.categoryName} · {OPPORTUNITY_TYPE_LABELS[listing.type] ?? listing.type}
            </p>
            <h2 className="mt-1 text-base font-bold text-ink-primary">
              <Link href={`/opportunities/${encodeURIComponent(listing.slug)}`} className="hover:underline">
                {listing.title}
              </Link>
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">{listing.organisation}</p>
            <p className="mt-2 line-clamp-2 text-sm text-ink-secondary">{listing.description}</p>
            <p className="mt-3 text-xs text-ink-secondary">
              {listing.remote ? 'Remote' : listing.location ?? 'Location not given'} · Deadline {day(listing.expiresAt)}
              {listing.closingSoon ? ' · Closing soon' : ''}
            </p>
          </li>
        ))}
      </ul>

      {nextCursor && (
        <p className="mt-6">
          <Link href={query({ cursor: nextCursor })} className="rounded-full border border-line-strong px-4 py-2 text-xs font-semibold text-ink-secondary hover:text-ink-primary">
            Older listings
          </Link>
        </p>
      )}
    </div>
  );
}
