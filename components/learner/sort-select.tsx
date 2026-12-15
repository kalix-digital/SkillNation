'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

/**
 * Plain sort dropdown for learner lists (My Bookmarks, My Reviews).
 *
 * It submits as a GET form without JavaScript, and with JavaScript it navigates as soon as the
 * choice changes. Every other query value is kept.
 */
export function SortSelect({
  value,
  options,
  basePath,
  params = {},
  label,
}: {
  value: string;
  options: { value: string; label: string }[];
  basePath: string;
  params?: Record<string, string | undefined>;
  label: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function go(next: string) {
    const query = new URLSearchParams();
    for (const [key, entry] of Object.entries(params)) {
      if (entry && key !== 'sort' && key !== 'page') query.set(key, entry);
    }
    query.set('sort', next);
    startTransition(() => router.push(`${basePath}?${query.toString()}`));
  }

  return (
    <form action={basePath} method="get" className="flex items-center">
      {Object.entries(params).map(([key, entry]) =>
        key === 'sort' || key === 'page' || !entry ? null : (
          <input key={key} type="hidden" name={key} value={entry} />
        ),
      )}
      <label htmlFor={label} className="sr-only">
        Sort
      </label>
      <select
        id={label}
        name="sort"
        defaultValue={value}
        disabled={pending}
        onChange={(event) => go(event.target.value)}
        className="rounded-full border border-white/15 bg-surface-raised/70 px-4 py-2 text-xs font-medium text-ink-primary focus:border-violet-accent focus:outline-none"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <noscript>
        <button type="submit" className="ml-2 rounded-full border border-white/15 px-3 py-2 text-xs">
          Sort
        </button>
      </noscript>
    </form>
  );
}
