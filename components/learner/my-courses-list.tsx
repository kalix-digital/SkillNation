'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { formatDuration } from '@/lib/money';
import { ProgressRing } from '@/components/learning/progress-ring';

export type MyCourseItem = {
  courseId: string;
  slug: string;
  title: string;
  status: 'active' | 'completed';
  percent: number;
  completedLessons: number;
  totalLessons: number;
  durationMinutes: number | null;
  enrolledAt: string;
  href: string;
  courseHref: string;
};

type Tab = 'all' | 'active' | 'completed';
type Sort = 'recent' | 'progress' | 'title';

const CARD_TONES = [
  'bg-[linear-gradient(150deg,#7C3AED_0%,#4C1D95_100%)]',
  'bg-[linear-gradient(150deg,#0EA5E9_0%,#075985_100%)]',
  'bg-[linear-gradient(150deg,#F59E0B_0%,#B45309_100%)]',
  'bg-[linear-gradient(150deg,#EC4899_0%,#9D174D_100%)]',
];

function enrolledLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `Enrolled: ${date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

function actionLabel(item: MyCourseItem): string {
  if (item.status === 'completed') return 'Review Course';
  return item.percent === 0 ? 'Start Course' : 'Continue Learning';
}

/**
 * The list half of My Courses (Product Owner's mock, 14 December 2026): a search box, a filter
 * panel, three state tabs and one card per enrolment. Everything on a card is a stored value; the
 * tabs are the two states the enrolment table has, so a tab never comes up empty by design.
 */
export function MyCoursesList({ items }: { items: MyCourseItem[] }) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<Tab>('all');
  const [sort, setSort] = useState<Sort>('recent');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const counts = useMemo(
    () => ({
      all: items.length,
      active: items.filter((item) => item.status === 'active').length,
      completed: items.filter((item) => item.status === 'completed').length,
    }),
    [items],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = items.filter((item) => {
      if (tab !== 'all' && item.status !== tab) return false;
      if (needle && !item.title.toLowerCase().includes(needle)) return false;
      return true;
    });
    return filtered.sort((a, b) => {
      if (sort === 'progress') return b.percent - a.percent;
      if (sort === 'title') return a.title.localeCompare(b.title);
      return b.enrolledAt.localeCompare(a.enrolledAt);
    });
  }, [items, query, sort, tab]);

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: 'all', label: 'All Courses', count: counts.all },
    { id: 'active', label: 'In Progress', count: counts.active },
    { id: 'completed', label: 'Completed', count: counts.completed },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="6.5" />
            <path strokeLinecap="round" d="m16 16 4 4" />
          </svg>
          <label htmlFor="course-search" className="sr-only">
            Search your courses
          </label>
          <input
            id="course-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search your courses..."
            className="h-11 w-full rounded-full border border-surface-line bg-surface-raised pl-10 pr-4 text-sm text-ink-primary placeholder:text-ink-muted"
          />
        </div>

        <button
          type="button"
          aria-expanded={filtersOpen}
          aria-controls="course-filters"
          onClick={() => setFiltersOpen((open) => !open)}
          className={`inline-flex h-11 items-center gap-2 rounded-full border px-5 text-sm font-semibold transition-colors ${
            filtersOpen ? 'border-violet-accent bg-violet-accent/15 text-ink-primary' : 'border-surface-line text-ink-secondary hover:text-ink-primary'
          }`}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path strokeLinecap="round" d="M4 6h16M7 12h10M10 18h4" />
          </svg>
          Filter
        </button>
      </div>

      {filtersOpen && (
        <div id="course-filters" className="mt-3 rounded-2xl border border-white/10 bg-surface-raised/80 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Sort by</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {(
              [
                { id: 'recent', label: 'Newest enrolment' },
                { id: 'progress', label: 'Progress' },
                { id: 'title', label: 'Title' },
              ] as { id: Sort; label: string }[]
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={sort === option.id}
                onClick={() => setSort(option.id)}
                className={`rounded-full border px-4 py-2 text-xs font-semibold ${
                  sort === option.id
                    ? 'border-transparent bg-violet-accent text-white'
                    : 'border-surface-line text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div role="tablist" aria-label="Course state" className="mt-5 flex flex-wrap gap-2 sm:gap-3">
        {tabs.map((item) => {
          const selected = tab === item.id;
          return (
            <button
              key={item.id}
              role="tab"
              type="button"
              id={`tab-${item.id}`}
              aria-selected={selected}
              aria-controls="course-panels"
              onClick={() => setTab(item.id)}
              className={`rounded-full border px-4 py-2.5 text-xs font-semibold transition-colors sm:text-sm ${
                selected
                  ? 'border-transparent bg-[linear-gradient(120deg,#A855F7_0%,#6D28D9_100%)] text-white'
                  : 'border-surface-line text-ink-secondary hover:text-ink-primary'
              }`}
            >
              {item.label} ({item.count})
            </button>
          );
        })}
      </div>

      <div id="course-panels" role="tabpanel" aria-labelledby={`tab-${tab}`} className="mt-5">
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-surface-raised/80 p-10 text-center">
            <p className="text-base font-semibold">
              {items.length === 0
                ? 'You have not enrolled in a course yet'
                : query
                  ? 'No course matches your search'
                  : 'Nothing in this tab yet'}
            </p>
            <p className="mt-2 text-sm text-ink-secondary">
              {items.length === 0
                ? 'Free courses let you start learning immediately and track your progress.'
                : 'Try another tab or clear the search.'}
            </p>
            <Link className="btn-primary mt-5" href="/courses?price=free">
              Browse courses
            </Link>
          </div>
        ) : (
          <ul className="grid gap-4 lg:grid-cols-2">
            {visible.map((item, index) => {
              const tone = item.status === 'completed' ? 'complete' : item.percent > 0 ? 'active' : 'idle';
              const badge =
                item.status === 'completed'
                  ? { text: 'Completed', className: 'bg-[#34D399] text-[#06281C]' }
                  : item.percent > 0
                    ? { text: 'In Progress', className: 'bg-[#38C6F4] text-[#04222E]' }
                    : { text: 'Not Started', className: 'bg-[#4B5563] text-white' };
              const barColor = item.status === 'completed' ? '#34D399' : item.percent > 0 ? '#A855F7' : '#4B5563';
              return (
                <li
                  key={item.courseId}
                  className="flex flex-col gap-4 overflow-hidden rounded-2xl border border-white/10 bg-surface-raised/80 p-4 sm:flex-row"
                >
                  <div
                    className={`relative hidden h-full min-h-[168px] w-40 shrink-0 items-center justify-center rounded-xl sm:flex ${
                      CARD_TONES[index % CARD_TONES.length]
                    }`}
                  >
                    <span aria-hidden="true" className="text-4xl font-black text-white/30">
                      {item.title.slice(0, 2).toUpperCase()}
                    </span>
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-3">
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${badge.className}`}>{badge.text}</span>
                      <details className="relative">
                        <summary
                          aria-label={`More about ${item.title}`}
                          className="flex h-7 w-9 cursor-pointer list-none items-center justify-center rounded-full border border-surface-line text-ink-secondary [&::-webkit-details-marker]:hidden"
                        >
                          <span aria-hidden="true">•••</span>
                        </summary>
                        <div className="absolute right-0 top-9 z-10 w-52 rounded-xl border border-surface-line bg-surface-overlay p-1 text-xs shadow-xl">
                          <Link href={item.courseHref} className="block rounded-lg px-3 py-2 text-ink-secondary hover:bg-surface-raised hover:text-ink-primary">
                            Course details
                          </Link>
                          <Link href={item.href} className="block rounded-lg px-3 py-2 text-ink-secondary hover:bg-surface-raised hover:text-ink-primary">
                            {item.status === 'completed' ? 'Review lessons' : 'Open lessons'}
                          </Link>
                        </div>
                      </details>
                    </div>

                    <h2 className="mt-2 line-clamp-2 text-lg font-bold leading-snug">
                      <Link href={item.courseHref} className="hover:underline">
                        {item.title}
                      </Link>
                    </h2>

                    <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true" fill="currentColor">
                          <path d="M8 5.5v13l11-6.5-11-6.5Z" />
                        </svg>
                        {item.completedLessons} / {item.totalLessons} Lessons
                      </span>
                      {item.durationMinutes !== null && (
                        <span className="inline-flex items-center gap-1.5">
                          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                            <circle cx="12" cy="12" r="8" />
                            <path strokeLinecap="round" d="M12 8v4.5l3 1.8" />
                          </svg>
                          {formatDuration(item.durationMinutes)}
                        </span>
                      )}
                    </p>

                    <div className="mt-3 flex items-center gap-3">
                      <div
                        className="h-2 flex-1 overflow-hidden rounded-full bg-surface-line"
                        role="progressbar"
                        aria-valuenow={item.percent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${item.title} progress`}
                      >
                        <div className="h-full rounded-full" style={{ width: `${item.percent}%`, background: barColor }} />
                      </div>
                      <span className="w-10 text-right text-xs font-semibold">{item.percent}%</span>
                      <span className="sm:hidden">
                        <ProgressRing percent={item.percent} tone={tone} size={38} />
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-muted">
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                          <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
                          <path strokeLinecap="round" d="M8 3v4m8-4v4M3.5 10h17" />
                        </svg>
                        {enrolledLabel(item.enrolledAt)}
                      </span>
                      <Link
                        href={item.href}
                        className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#FBBF24_0%,#F97316_100%)] px-4 py-2 text-xs font-bold text-[#241500] transition-opacity hover:opacity-90"
                      >
                        {actionLabel(item)}
                        <span aria-hidden="true">→</span>
                      </Link>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
