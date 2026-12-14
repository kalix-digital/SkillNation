'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { formatDuration } from '@/lib/money';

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
  completedAt: string | null;
  imageSrc: string;
  imageRemote: boolean;
  href: string;
  courseHref: string;
};

type Tab = 'all' | 'active' | 'completed';
type Sort = 'recent' | 'progress' | 'title';

function dateLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function actionLabel(item: MyCourseItem): string {
  if (item.status === 'completed') return 'Review Course';
  return item.percent === 0 ? 'Start Course' : 'Continue Learning';
}

/**
 * The list half of My Courses, drawn to the Product Owner's sample (16 December 2026).
 *
 * The search box and the Filter button sit on one row, as the sample draws them above the
 * tabs. The Filter button opens a small panel with the three sort orders over the learner's
 * own enrolments; it saves nothing and pretends to nothing else. The tabs are the sample's
 * course states minus Wishlist: there is no wishlist store, so that tab is not drawn. Each
 * card carries the real catalogue photo, the status pill, the lessons and length figures,
 * the progress bar, the enrolled date (the sample's completed date on a finished card) and
 * the action button into the lesson player.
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

  const tabs: { id: Tab; label: string; count: number; icon: React.ReactNode }[] = [
    {
      id: 'all',
      label: 'All Courses',
      count: counts.all,
      icon: (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
          <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
          <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
          <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
        </svg>
      ),
    },
    {
      id: 'active',
      label: 'In Progress',
      count: counts.active,
      icon: (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true" fill="currentColor">
          <path d="M8 5.5v13l11-6.5-11-6.5Z" />
        </svg>
      ),
    },
    {
      id: 'completed',
      label: 'Completed',
      count: counts.completed,
      icon: (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4">
          <path strokeLinecap="round" strokeLinejoin="round" d="m5 12.5 4.5 4.5L19 7" />
        </svg>
      ),
    },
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
          className={`ml-auto inline-flex h-11 items-center gap-2 rounded-full border px-5 text-sm font-semibold transition-colors ${
            filtersOpen
              ? 'border-violet-accent bg-violet-accent/15 text-ink-primary'
              : 'border-surface-line text-ink-secondary hover:text-ink-primary'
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
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold transition-colors sm:text-sm ${
                selected
                  ? 'border-transparent bg-[linear-gradient(120deg,#A855F7_0%,#6D28D9_100%)] text-white'
                  : 'border-surface-line bg-surface-raised text-ink-secondary hover:text-ink-primary'
              }`}
            >
              {item.icon}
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
          <ul className="grid gap-4 md:grid-cols-2">
            {visible.map((item) => {
              const badge =
                item.status === 'completed'
                  ? { text: 'Completed', className: 'bg-[#34D399] text-[#06281C]' }
                  : item.percent > 0
                    ? { text: 'In Progress', className: 'bg-[#38C6F4] text-[#04222E]' }
                    : { text: 'Not Started', className: 'bg-[#4B5563] text-white' };
              const barColor =
                item.status === 'completed' ? '#34D399' : item.percent > 0 ? '#A855F7' : '#4B5563';
              const footLabel =
                item.status === 'completed' && item.completedAt
                  ? `Completed: ${dateLabel(item.completedAt)}`
                  : `Enrolled: ${dateLabel(item.enrolledAt)}`;
              return (
                <li
                  key={item.courseId}
                  className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface-raised/80"
                >
                  <div className="relative h-40 overflow-hidden sm:h-44">
                    <Image
                      src={item.imageSrc}
                      alt=""
                      fill
                      sizes="(min-width: 768px) 50vw, 92vw"
                      className="object-cover"
                      unoptimized={item.imageRemote}
                    />
                    <span
                      className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold ${badge.className}`}
                    >
                      {badge.text}
                    </span>
                    <details className="absolute right-3 top-3">
                      <summary
                        aria-label={`More about ${item.title}`}
                        className="flex h-7 w-9 cursor-pointer list-none items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm [&::-webkit-details-marker]:hidden"
                      >
                        <span aria-hidden="true">•••</span>
                      </summary>
                      <div className="absolute right-0 top-9 z-10 w-52 rounded-xl border border-surface-line bg-surface-overlay p-1 text-xs shadow-xl">
                        <Link
                          href={item.courseHref}
                          className="block rounded-lg px-3 py-2 text-ink-secondary hover:bg-surface-raised hover:text-ink-primary"
                        >
                          Course details
                        </Link>
                        <Link
                          href={item.href}
                          className="block rounded-lg px-3 py-2 text-ink-secondary hover:bg-surface-raised hover:text-ink-primary"
                        >
                          {item.status === 'completed' ? 'Review lessons' : 'Open lessons'}
                        </Link>
                      </div>
                    </details>
                  </div>

                  <div className="flex flex-1 flex-col p-4 sm:p-5">
                    <h3 className="line-clamp-2 text-base font-bold leading-snug sm:text-lg">
                      <Link href={item.courseHref} className="hover:underline">
                        {item.title}
                      </Link>
                    </h3>

                    <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true" fill="currentColor">
                          <path d="M8 5.5v13l11-6.5-11-6.5Z" />
                        </svg>
                        {item.completedLessons} / {item.totalLessons} Lessons
                      </span>
                      {item.durationMinutes !== null && (
                        <span className="inline-flex items-center gap-1.5">
                          <svg
                            viewBox="0 0 24 24"
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                          >
                            <circle cx="12" cy="12" r="8" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4.5l3 1.8" />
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
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${item.percent}%`, background: barColor }}
                        />
                      </div>
                      <span className="w-10 shrink-0 text-right text-xs font-semibold">
                        {item.percent}%
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-muted">
                        {item.status === 'completed' ? (
                          <svg
                            viewBox="0 0 24 24"
                            className="h-3.5 w-3.5 text-[#34D399]"
                            aria-hidden="true"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8 21h8m-4-4v4m-5-17h10v5a5 5 0 0 1-10 0V4Zm10 1h3a1 1 0 0 1 1 1 4 4 0 0 1-4 4M7 5H4a1 1 0 0 0-1 1 4 4 0 0 0 4 4" />
                          </svg>
                        ) : (
                          <svg
                            viewBox="0 0 24 24"
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                          >
                            <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
                            <path strokeLinecap="round" d="M8 3v4m8-4v4M3.5 10h17" />
                          </svg>
                        )}
                        {footLabel}
                      </span>
                      <Link
                        href={item.href}
                        className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F97316_100%)] px-4 py-2 text-xs font-bold text-[#241500] transition-opacity hover:opacity-90"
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
