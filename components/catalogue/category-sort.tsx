'use client';

import { useRouter } from 'next/navigation';

const OPTIONS = [
  { value: 'popular', label: 'Most Popular' },
  { value: 'name', label: 'Name A–Z' },
] as const;

/** Sort control for the category index; a plain GET form, so it also works without JavaScript. */
export function CategorySort({
  value,
  params,
}: {
  value: string;
  params: Record<string, string | undefined>;
}) {
  const router = useRouter();

  return (
    <form action="/categories" method="get" className="flex items-center">
      {Object.entries(params).map(([key, entry]) =>
        key === 'sort' || !entry ? null : <input key={key} type="hidden" name={key} value={entry} />,
      )}
      <label htmlFor="category-sort" className="sr-only">
        Sort categories
      </label>
      <select
        id="category-sort"
        name="sort"
        defaultValue={value}
        onChange={(event) => {
          const query = new URLSearchParams();
          for (const [key, entry] of Object.entries(params)) {
            if (entry && key !== 'sort') query.set(key, entry);
          }
          query.set('sort', event.target.value);
          router.push(`/categories?${query.toString()}`);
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
