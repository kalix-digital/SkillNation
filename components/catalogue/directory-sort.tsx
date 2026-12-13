'use client';

import { useRouter } from 'next/navigation';

const OPTIONS = [
  { value: 'popular', label: 'Most Courses' },
  { value: 'name', label: 'Name A–Z' },
] as const;

/**
 * Sort control for the instructor directory (Product Owner mock, 13 December 2026).
 *
 * A plain GET form like the catalogue's sort, so it also works without JavaScript; with JavaScript
 * the choice navigates as soon as it changes and every other filter is carried along.
 */
export function DirectorySort({
  value,
  params,
}: {
  value: string;
  params: Record<string, string | undefined>;
}) {
  const router = useRouter();

  return (
    <form action="/instructors" method="get" className="flex items-center">
      {Object.entries(params).map(([key, entry]) =>
        key === 'sort' || !entry ? null : <input key={key} type="hidden" name={key} value={entry} />,
      )}
      <label htmlFor="instructors-sort" className="sr-only">
        Sort instructors
      </label>
      <select
        id="instructors-sort"
        name="sort"
        defaultValue={value}
        onChange={(event) => {
          const query = new URLSearchParams();
          for (const [key, entry] of Object.entries(params)) {
            if (entry && key !== 'sort') query.set(key, entry);
          }
          query.set('sort', event.target.value);
          router.push(`/instructors?${query.toString()}`);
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
