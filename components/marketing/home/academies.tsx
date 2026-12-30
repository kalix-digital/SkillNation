import Link from 'next/link';
import { CategoryIcon, categoryTileClass } from '@/components/catalogue/category-icon';
import type { Academy, Category } from '@/modules/catalogue';

/**
 * "Explore Your Interests" (home redesign, 29 December 2026; academy links, 29 December 2026).
 *
 * Each tile is a real academy from the catalogue, with its drawn glyph and gradient tile, and links
 * to the academy page. That page lists its categories, which link on to the category pages. While
 * the academy hub has no active academies, the strip falls back to the real category tiles so the
 * section never looks empty. The strip hides when there are no rows at all.
 */
const ACADEMY_TILE: Record<string, string> = {
  'category.yellow': 'bg-tile-orange',
  'category.orange': 'bg-tile-orange',
  'category.violet': 'bg-tile-violet',
  'category.blue': 'bg-tile-blue',
  'category.pink': 'bg-tile-pink',
  'category.green': 'bg-tile-violet',
};

function academyTileClass(accentColour: string | null): string {
  return ACADEMY_TILE[accentColour ?? ''] ?? 'bg-tile-violet';
}

function AcademyGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 9.5 12 5l9 4.5-9 4.5-9-4.5Z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.5 11.3v4.2c0 1.4 2.5 2.8 5.5 2.8s5.5-1.4 5.5-2.8v-4.2M21 9.5v5" />
    </svg>
  );
}

export function HomeAcademies({ academies, categories }: { academies: Academy[]; categories: Category[] }) {
  const useAcademies = academies.length > 0;
  if (!useAcademies && categories.length === 0) return null;

  return (
    <section aria-labelledby="home-academies" className="mx-auto max-w-page px-5 py-12 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ember-from">
            <span aria-hidden="true" className="inline-block h-0.5 w-6 rounded bg-ember-from" />
            Popular Academic Fields
          </p>
          <h2 id="home-academies" className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Explore Your Interests
          </h2>
        </div>
        <Link
          href={useAcademies ? '/academies' : '/categories'}
          className="inline-flex items-center gap-2 rounded-full border border-white/20 px-5 py-2 text-sm font-medium text-ink-primary transition-colors hover:border-white/40"
        >
          View All Academics
          <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
          </svg>
        </Link>
      </div>

      {useAcademies ? (
        <ul className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
          {academies.slice(0, 6).map((academy) => (
            <li key={academy.id}>
              <Link
                href={`/academies/${academy.slug}`}
                className={`group flex h-full min-h-[7.5rem] flex-col items-center justify-center gap-2 rounded-2xl px-3 py-5 text-center text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-1 ${academyTileClass(academy.accentColour)}`}
              >
                <AcademyGlyph />
                <span className="text-sm font-bold leading-snug">{academy.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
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
      )}
    </section>
  );
}
