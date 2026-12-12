'use client';

import { useRouter } from 'next/navigation';

const OPTIONS = [
  { value: 'popular', label: 'Most Popular' },
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
] as const;

/**
 * Sort control for the catalogue (Product Owner mock, 12 December 2026).
 *
 * It is a plain GET form, so it submits without JavaScript; with JavaScript the choice navigates
 * as soon as it changes, which is what the mock shows. Every other filter is carried along.
 */
export function CatalogueSort({
  value,
  params,
}: {
  value: string;
  params: Record<string, string | undefined>;
}) {
  const router = useRouter();

  return (
    <form action="/courses" method="get" className="flex items-center">
      {Object.entries(params).map(([key, entry]) =>
        key === 'sort' || !entry ? null : <input key={key} type="hidden" name={key} value={entry} />,
      )}
      <label htmlFor="courses-sort" className="sr-only">
        Sort courses
      </label>
      <select
        id="courses-sort"
        name="sort"
        defaultValue={value}
        onChange={(event) => {
          const query = new URLSearchParams();
          for (const [key, entry] of Object.entries(params)) {
            if (entry && key !== 'sort') query.set(key, entry);
          }
          query.set('sort', event.target.value);
          router.push(`/courses?${query.toString()}`);
        }}
        className="rounded-xl border border-white/10 bg-surface-raised/70 px-3 py-2 text-sm text-ink-primary focus:outline-none"
      >
        {OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <noscript>
        <button type="submit" className="ml-2 rounded-xl border border-white/10 px-3 py-2 text-sm">
          Sort
        </button>
      </noscript>
    </form>
  );
}
