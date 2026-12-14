'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { FAQ_CATEGORIES, matchesQuery, type FaqCategory } from './faq-content';
import { ArrowIcon, ChevronIcon, HelpIcon, SearchIcon } from './icons';

/**
 * The FAQ browser: a search box, a category list and the answers.
 *
 * Filtering happens in the browser, so typing is instant and the page needs no request. Each
 * answer is a native `<details>`, which works with no JavaScript and closes when another opens
 * only if the reader chooses. On a narrow screen the category list collapses into a disclosure,
 * as the design requires; on a wide screen it is the left column.
 */

function matchesCategory(category: FaqCategory, query: string): FaqCategory | null {
  const items = category.items.filter((item) => matchesQuery(item, query));
  if (items.length === 0) return null;
  return { ...category, items };
}

function CategoryList({
  counts,
  active,
  onSelect,
}: {
  counts: { id: string; title: string; icon: FaqCategory['icon']; count: number }[];
  active: string | null;
  onSelect: (id: string | null) => void;
}) {
  return (
    <ul className="space-y-1.5">
      <li>
        <button
          type="button"
          onClick={() => onSelect(null)}
          aria-pressed={active === null}
          className={`flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-sm transition-colors ${
            active === null
              ? 'bg-violet-accent/15 font-semibold text-ink-primary ring-1 ring-violet-accent/40'
              : 'text-ink-secondary hover:bg-surface-overlay/60 hover:text-ink-primary'
          }`}
        >
          <span className="flex items-center gap-3">
            <span aria-hidden="true" className="text-violet-accent">
              <HelpIcon name="general" className="h-4 w-4" />
            </span>
            All questions
          </span>
          <span className="rounded-full bg-surface-overlay px-2 py-0.5 text-xs text-ink-muted">
            {counts.reduce((total, entry) => total + entry.count, 0)}
          </span>
        </button>
      </li>
      {counts.map((category) => {
        const selected = active === category.id;
        return (
          <li key={category.id}>
            <button
              type="button"
              onClick={() => onSelect(selected ? null : category.id)}
              aria-pressed={selected}
              className={`flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-sm transition-colors ${
                selected
                  ? 'bg-violet-accent/15 font-semibold text-ink-primary ring-1 ring-violet-accent/40'
                  : 'text-ink-secondary hover:bg-surface-overlay/60 hover:text-ink-primary'
              }`}
            >
              <span className="flex items-center gap-3">
                <span aria-hidden="true" className={selected ? 'text-violet-accent' : 'text-ink-muted'}>
                  <HelpIcon name={category.icon} className="h-4 w-4" />
                </span>
                {category.title}
              </span>
              <span className="flex items-center gap-2">
                <span className="rounded-full bg-surface-overlay px-2 py-0.5 text-xs text-ink-muted">{category.count}</span>
                <ChevronIcon className="h-3.5 w-3.5 text-ink-muted" />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function FaqBrowser({ initialQuery = '' }: { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const counts = useMemo(
    () =>
      FAQ_CATEGORIES.map((category) => ({
        id: category.id,
        title: category.title,
        icon: category.icon,
        count: category.items.length,
      })),
    [],
  );

  const groups = useMemo(() => {
    const searched = FAQ_CATEGORIES.filter((category) => !activeCategory || category.id === activeCategory)
      .map((category) => matchesCategory(category, query))
      .filter((category): category is FaqCategory => category !== null);
    return searched;
  }, [query, activeCategory]);

  const shown = groups.reduce((total, group) => total + group.items.length, 0);

  return (
    <div className="grid gap-6 lg:grid-cols-[18rem_1fr] lg:items-start">
      <div className="space-y-4">
        <div className="rounded-2xl border border-white/10 bg-surface-raised/80 p-4">
          <label htmlFor="faq-search" className="flex items-center justify-between gap-3 text-sm font-semibold text-ink-primary">
            Search answers
            <span className="text-xs font-normal text-ink-muted">{shown} shown</span>
          </label>
          <div className="mt-3 flex items-center gap-2 rounded-full border border-white/10 bg-surface-overlay/60 px-4 py-2.5 focus-within:border-violet-accent/60">
            <SearchIcon className="h-4 w-4 shrink-0 text-ink-muted" />
            <input
              id="faq-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search for answers…"
              className="w-full bg-transparent text-sm text-ink-primary outline-none placeholder:text-ink-muted"
            />
          </div>
        </div>

        <details className="group rounded-2xl border border-white/10 bg-surface-raised/80 p-4 lg:hidden">
          <summary className="flex cursor-pointer items-center justify-between text-sm font-semibold text-ink-primary [&_summary::-webkit-details-marker]:hidden [&::-webkit-details-marker]:hidden">
            Browse by category
            <ChevronIcon className="h-4 w-4 rotate-90 text-ink-muted transition-transform group-open:-rotate-90" />
          </summary>
          <div className="mt-3">
            <CategoryList counts={counts} active={activeCategory} onSelect={setActiveCategory} />
          </div>
        </details>

        <div className="hidden rounded-2xl border border-white/10 bg-surface-raised/80 p-4 lg:block">
          <h2 className="px-1 pb-2 text-sm font-semibold text-ink-primary">Browse by category</h2>
          <CategoryList counts={counts} active={activeCategory} onSelect={setActiveCategory} />
        </div>
      </div>

      <div className="space-y-6">
        {shown === 0 && (
          <div className="rounded-2xl border border-white/10 bg-surface-raised/80 p-8 text-center">
            <p className="text-base font-semibold text-ink-primary">No answer matches “{query}”.</p>
            <p className="mt-2 text-sm text-ink-secondary">
              Try a shorter word, or send your question to the support team.
            </p>
            <Link
              href="/contact"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-ember-gradient px-5 py-3 text-sm font-bold text-surface-base"
            >
              Contact support
              <ArrowIcon />
            </Link>
          </div>
        )}

        {groups.map((group) => (
          <section key={group.id} id={group.id} aria-labelledby={`${group.id}-heading`} className="scroll-mt-28">
            <h2 id={`${group.id}-heading`} className="flex items-center gap-3 text-lg font-bold tracking-tight text-ink-primary">
              <span aria-hidden="true" className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-violet-accent/15 text-violet-accent">
                <HelpIcon name={group.icon} className="h-4 w-4" />
              </span>
              {group.title}
              <span className="rounded-full bg-surface-overlay px-2 py-0.5 text-xs font-medium text-ink-muted">
                {group.items.length}
              </span>
            </h2>
            <div className="mt-3 space-y-2.5">
              {group.items.map((item) => (
                <details
                  key={item.id}
                  id={item.id}
                  className="group scroll-mt-28 rounded-xl border border-white/10 bg-surface-raised px-5 py-4 [&_summary::-webkit-details-marker]:hidden"
                >
                  <summary className="flex cursor-pointer items-center justify-between gap-4 text-sm font-semibold text-ink-primary">
                    {item.question}
                    <span aria-hidden="true" className="relative h-4 w-4 shrink-0 text-violet-accent">
                      <span className="absolute left-0 top-1/2 h-0.5 w-4 -translate-y-1/2 rounded bg-current" />
                      <span className="absolute left-1/2 top-0 h-4 w-0.5 -translate-x-1/2 rounded bg-current transition-transform group-open:scale-y-0" />
                    </span>
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-ink-secondary">{item.answer}</p>
                  {item.href && (
                    <Link
                      href={item.href.url}
                      className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#FF9A3D] hover:underline"
                    >
                      {item.href.label}
                      <ArrowIcon className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
