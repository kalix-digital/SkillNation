'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { Tool } from '@/modules/tools/domain/tool';
import { TOOL_CATEGORIES, toolCategoryLabel } from '@/modules/tools/domain/tool';
import { ToolGlyph, toolTileClass } from './tool-glyph';

/**
 * Public tools list (SN-FS-TOOLS-001 F01, §7).
 *
 * Search and category chips filter the active tool rows already delivered by the server. No input
 * is sent anywhere: filtering runs in the browser. Each tool is grouped under its fixed category.
 */
export function ToolsExplorer({ tools }: { tools: Tool[] }) {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [category, setCategory] = useState<string>('all');

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim().toLowerCase()), 200);
    return () => clearTimeout(timer);
  }, [query]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: tools.length };
    for (const item of tools) map[item.categoryKey] = (map[item.categoryKey] ?? 0) + 1;
    return map;
  }, [tools]);

  const filtered = useMemo(() => {
    return tools.filter((tool) => {
      if (category !== 'all' && tool.categoryKey !== category) return false;
      if (!debounced) return true;
      const haystack = `${tool.name} ${tool.summary} ${tool.description}`.toLowerCase();
      return haystack.includes(debounced);
    });
  }, [tools, category, debounced]);

  const hasFilters = debounced.length > 0 || category !== 'all';

  function clearFilters() {
    setQuery('');
    setDebounced('');
    setCategory('all');
  }

  if (tools.length === 0) {
    return (
      <div className="rounded-2xl border border-white/10 bg-surface-raised p-10 text-center">
        <p className="text-lg font-semibold">No tools are published yet</p>
        <p className="mt-2 text-sm text-ink-secondary">
          Tools appear here after they pass verification and staff activate them. Browse courses in
          the meantime.
        </p>
        <Link className="btn-ghost mt-5" href="/courses">
          Browse all courses
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCategory('all')}
          aria-pressed={category === 'all'}
          className={`rounded-full px-4 py-2 text-sm transition-colors ${
            category === 'all'
              ? 'bg-violet-accent font-semibold text-white'
              : 'bg-surface-raised text-ink-secondary hover:text-ink-primary'
          }`}
        >
          All ({counts.all ?? 0})
        </button>
        {TOOL_CATEGORIES.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setCategory(item.key)}
            aria-pressed={category === item.key}
            className={`rounded-full px-4 py-2 text-sm transition-colors ${
              category === item.key
                ? 'bg-violet-accent font-semibold text-white'
                : 'bg-surface-raised text-ink-secondary hover:text-ink-primary'
            }`}
          >
            {item.label} ({counts[item.key] ?? 0})
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label htmlFor="tools-search" className="sr-only">
          Search tools
        </label>
        <div className="flex w-full items-center gap-2 rounded-full border border-white/10 bg-surface-overlay/90 px-4 py-1.5 sm:max-w-md">
          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path strokeLinecap="round" d="m20 20-3.5-3.5" />
          </svg>
          <input
            id="tools-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search tools..."
            className="min-w-0 flex-1 bg-transparent py-1.5 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none"
          />
        </div>
        {hasFilters && (
          <button type="button" onClick={clearFilters} className="text-sm text-violet-accent hover:underline">
            Clear filters
          </button>
        )}
        <p role="status" className="text-sm text-ink-secondary sm:ml-auto">
          Showing {filtered.length} {filtered.length === 1 ? 'tool' : 'tools'}
        </p>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-white/10 bg-surface-raised p-10 text-center">
          <p className="text-lg font-semibold">No tools match your filters</p>
          <p className="mt-2 text-sm text-ink-secondary">
            Try another search word or choose a different category.
          </p>
          <button type="button" onClick={clearFilters} className="btn-ghost mt-5">
            Clear filters
          </button>
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {TOOL_CATEGORIES.map((group) => {
            const items = filtered.filter((tool) => tool.categoryKey === group.key);
            if (items.length === 0) return null;
            return (
              <section key={group.key} aria-labelledby={`tools-${group.key}`}>
                <h2
                  id={`tools-${group.key}`}
                  className="flex items-center gap-3 text-xl font-extrabold tracking-tight sm:text-2xl"
                >
                  <span aria-hidden="true" className="inline-block h-1 w-6 rounded bg-ember-from" />
                  {group.label}
                  <span className="text-sm font-medium text-ink-muted">({items.length})</span>
                </h2>
                <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {items.map((tool) => (
                    <li key={tool.id}>
                      <Link
                        href={`/tools/${tool.slug}`}
                        className="group flex h-full items-start gap-4 rounded-2xl border border-white/10 bg-surface-raised/70 p-4 transition-transform duration-200 hover:-translate-y-0.5 hover:border-white/25"
                      >
                        <span
                          className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-lg shadow-black/25 ${toolTileClass(tool.categoryKey)}`}
                        >
                          <ToolGlyph categoryKey={tool.categoryKey} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-base font-bold leading-snug text-ink-primary">
                            {tool.name}
                          </span>
                          <span className="mt-1 block text-sm leading-relaxed text-ink-secondary">
                            {tool.summary}
                          </span>
                          <span className="mt-2 inline-flex rounded-full bg-violet-accent/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-violet-accent">
                            {toolCategoryLabel(tool.categoryKey)}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
