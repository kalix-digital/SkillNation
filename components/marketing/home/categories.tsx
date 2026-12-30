import Link from 'next/link';
import { CategoryIcon, categoryTileClass } from '@/components/catalogue/category-icon';
import type { Category } from '@/modules/catalogue';

/**
 * "Explore Your Interests" (home redesign, 29 December 2026).
 *
 * Each tile is a real category from the catalogue, with its drawn glyph and gradient tile. The
 * strip hides when there are no categories.
 */
export function HomeCategories({ categories }: { categories: Category[] }) {
  if (categories.length === 0) return null;

  return (
    <section aria-labelledby="home-categories" className="mx-auto max-w-page px-5 py-12 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ember-from">
            <span aria-hidden="true" className="inline-block h-0.5 w-6 rounded bg-ember-from" />
            Popular Course Categories
          </p>
          <h2 id="home-categories" className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Explore Your Interests
          </h2>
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

      <ul className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
        {categories.slice(0, 6).map((category) => (
          <li key={category.id}>
            <Link
              href={`/categories/${category.slug}`}
              className={`group flex h-full min-h-[7.5rem] flex-col items-center justify-center gap-2 rounded-2xl px-3 py-5 text-center text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-1 ${categoryTileClass(category.slug)}`}
            >
              <CategoryIcon slug={category.slug} className="h-7 w-7" />
              <span className="text-sm font-bold leading-snug">{category.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
