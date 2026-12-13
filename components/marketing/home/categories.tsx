import Link from 'next/link';
import type { Category } from '@/modules/catalogue';

/**
 * Home category tiles (Product Owner redesign, 12 December 2026).
 *
 * The mock shows six fixed tiles. The catalogue owns the list, so the tiles are the published
 * categories, capped at six and coloured from a fixed rotation; a slug the rotation does not know
 * still gets a colour.
 */
const TILE_STYLES = [
  { bg: 'bg-tile-pink', icon: 'palette' },
  { bg: 'bg-tile-orange', icon: 'code' },
  { bg: 'bg-tile-blue', icon: 'megaphone' },
  { bg: 'bg-tile-violet', icon: 'chart' },
  { bg: 'bg-tile-green', icon: 'cloud' },
  { bg: 'bg-tile-yellow', icon: 'briefcase' },
] as const;

function TileIcon({ name }: { name: string }) {
  const common = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, 'aria-hidden': true } as const;
  if (name === 'palette' || name === 'briefcase') {
    if (name === 'briefcase') {
      return (
        <svg {...common} className="h-6 w-6">
          <rect x="3" y="7.5" width="18" height="12" rx="2.5" />
          <path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5M3 12.5h18" />
        </svg>
      );
    }
    return (
      <svg {...common} className="h-6 w-6">
        <path d="M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 1.6-3.2 2 2 0 0 1 1.6-3.2H19a2 2 0 0 0 2-2A9 9 0 0 0 12 3Z" />
        <circle cx="8.5" cy="10" r="1" fill="currentColor" stroke="none" />
        <circle cx="11" cy="7" r="1" fill="currentColor" stroke="none" />
        <circle cx="15" cy="8" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (name === 'code') {
    return (
      <svg {...common} className="h-6 w-6">
        <path strokeLinecap="round" strokeLinejoin="round" d="m9 8-4 4 4 4m6-8 4 4-4 4" />
      </svg>
    );
  }
  if (name === 'megaphone') {
    return (
      <svg {...common} className="h-6 w-6">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 10v4a2 2 0 0 0 2 2h1l3.5 3.5V6.5L7 10H6a2 2 0 0 0-2 0Zm10-3.5 5-2v15l-5-2" />
      </svg>
    );
  }
  if (name === 'chart') {
    return (
      <svg {...common} className="h-6 w-6">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 19h16M7 16V9m5 7V5m5 11v-4" />
      </svg>
    );
  }
  return (
    <svg {...common} className="h-6 w-6">
      <path strokeLinecap="round" strokeLinejoin="round" d="M7 18a4 4 0 0 1-.5-8 5.5 5.5 0 0 1 10.6-1A3.5 3.5 0 0 1 17.5 18Z" />
    </svg>
  );
}

export function HomeCategories({ categories }: { categories: Category[] }) {
  if (categories.length === 0) return null;
  const tiles = categories.slice(0, 6);

  return (
    <section id="categories" className="mx-auto max-w-page scroll-mt-24 px-5 py-14 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ember-from">
            <span aria-hidden="true" className="inline-block h-0.5 w-6 rounded bg-ember-from" />
            Popular Course Categories
          </p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Explore Top Categories</h2>
        </div>
        <Link
          href="/categories"
          className="inline-flex items-center gap-2 rounded-full border border-white/20 px-5 py-2 text-sm font-medium text-ink-primary transition-colors hover:border-white/40"
        >
          View All Categories
          <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
          </svg>
        </Link>
      </div>

      <div className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {tiles.map((category, index) => {
          const style = TILE_STYLES[index % TILE_STYLES.length] ?? { bg: 'bg-tile-violet', icon: 'chart' };
          return (
            <Link
              key={category.id}
              href={`/courses?category=${category.slug}`}
              className={`${style.bg} group flex min-h-[176px] flex-col justify-between rounded-2xl p-5 text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-1`}
            >
              <TileIcon name={style.icon} />
              <span className="text-base font-bold leading-snug">{category.name}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
