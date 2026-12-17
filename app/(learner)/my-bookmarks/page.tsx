import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { BookmarkToggle } from '@/components/bookmarks/bookmark-toggle';
import { SortSelect } from '@/components/learner/sort-select';
import { StarRating } from '@/components/reviews/star-rating';
import { getPageActor } from '@/lib/auth/page-actor';
import { courseImage } from '@/lib/catalogue/course-image';
import { formatBlogDate } from '@/modules/blog';
import {
  listMyBookmarks,
  type ArticleBookmark,
  type BookmarkItem,
  type CourseBookmark,
  type InstructorBookmark,
} from '@/modules/bookmarks';

export const metadata = { title: 'My Bookmarks' };

/**
 * My Bookmarks (Product Owner's sample `My_bookmarks_page.png`, 18 December 2026; P8-48).
 *
 * The page follows the sample: the purple banner with the Browse Courses button, the four tabs
 * with their counts, the sort dropdown, a grid of saved-item cards and the "Showing …" footer.
 * Every card is a row in `identity.bookmarks`: courses, instructors (approved profiles) and blog
 * articles. Each card's orange ribbon removes the bookmark. The sample's "..." menus are not
 * drawn because they would hold no action beyond the remove control that the ribbon already is.
 */
export const dynamic = 'force-dynamic';

const PAGE_SIZE = 6;

type KindFilter = 'all' | 'courses' | 'instructors' | 'articles';

const KIND_OF: Record<Exclude<KindFilter, 'all'>, BookmarkItem['kind']> = {
  courses: 'course',
  instructors: 'instructor',
  articles: 'article',
};

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'title', label: 'Title A–Z' },
];

function first(value: string | string[] | undefined): string {
  return typeof value === 'string' ? value : Array.isArray(value) ? value[0] ?? '' : '';
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function bookmarksHref(kind: KindFilter, sort: string, page: number): string {
  const query = new URLSearchParams();
  if (kind !== 'all') query.set('kind', kind);
  if (sort !== 'newest') query.set('sort', sort);
  if (page > 1) query.set('page', String(page));
  const search = query.toString();
  return search ? `/my-bookmarks?${search}` : '/my-bookmarks';
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function VerifiedIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" fill="currentColor">
      <path d="M12 2.5 14.3 4l2.7-.3 1 2.6 2.5 1.2-1 2.6 1 2.6-2.5 1.2-1 2.6-2.7-.3L12 17.7 9.7 16.2 7 16.5l-1-2.6L3.5 12.7l1-2.6-1-2.6L6 6.3l1-2.6L9.7 4 12 2.5Z" />
      <path d="m9.2 12.2 2 2 3.6-3.8" stroke="#0B0B14" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CourseCard({ item, nextPath }: { item: CourseBookmark; nextPath: string }) {
  const image = courseImage({ thumbnailUrl: item.thumbnailPath, category: { slug: item.categorySlug } });
  const enrolled = item.enrolmentStatus !== null;
  const percent = item.progressPercent ?? 0;
  const completed = item.enrolmentStatus === 'completed' || percent >= 100;
  const actionLabel = !enrolled
    ? 'View Course'
    : completed
      ? 'Review Course'
      : percent === 0
        ? 'Start Course'
        : 'Resume Course';
  const actionHref = enrolled ? `/learn/${item.courseId}` : `/courses/${item.courseSlug}`;

  return (
    <article className="relative flex gap-4 rounded-2xl border border-white/10 bg-surface-raised/80 p-4">
      <BookmarkToggle
        kind="course"
        targetId={item.courseId}
        initialActive
        nextPath={nextPath}
        variant="ribbon"
      />
      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-category-practical/25 sm:h-28 sm:w-28">
        <Image
          src={image.src}
          alt=""
          fill
          sizes="112px"
          className="object-cover"
          unoptimized={image.remote}
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="pr-7 text-sm font-bold leading-snug text-ink-primary">
          <Link href={`/courses/${item.courseSlug}`} className="hover:underline">
            {item.title}
          </Link>
        </h3>
        {item.instructorName && (
          <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-ink-secondary">
            <span
              aria-hidden="true"
              className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-violet-accent/25 text-[8px] font-bold text-white"
            >
              {initials(item.instructorName)}
            </span>
            <span className="truncate">{item.instructorName}</span>
            <VerifiedIcon />
          </p>
        )}
        <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
          {item.reviewCount > 0 && item.ratingAverage !== null ? (
            <>
              <StarRating value={item.ratingAverage} size="h-3.5 w-3.5" />
              <span className="font-bold text-ink-primary">{item.ratingAverage.toFixed(1)}</span>
              <span className="text-ink-muted">
                ({item.reviewCount} {item.reviewCount === 1 ? 'review' : 'reviews'})
              </span>
            </>
          ) : (
            <span className="text-ink-muted">No reviews yet</span>
          )}
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
          <Link
            href={actionHref}
            className="inline-flex items-center gap-1.5 rounded-full bg-violet-accent px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-violet-accent/85"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3 w-3" fill="currentColor">
              <path d="M8 5.5v13l11-6.5Z" />
            </svg>
            {actionLabel}
          </Link>
          <div
            className="h-1.5 min-w-[52px] flex-1 overflow-hidden rounded-full bg-surface-line"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${item.title} progress`}
          >
            <div
              className="h-full rounded-full"
              style={{
                width: `${percent}%`,
                background: completed
                  ? 'linear-gradient(90deg,#34D399,#0E9F5B)'
                  : 'linear-gradient(90deg,#FBBF24,#F97316)',
              }}
            />
          </div>
          <span className="w-8 shrink-0 text-right text-[11px] font-semibold">{percent}%</span>
        </div>
      </div>
    </article>
  );
}

function InstructorCard({ item, nextPath }: { item: InstructorBookmark; nextPath: string }) {
  return (
    <article className="relative flex flex-col rounded-2xl border border-white/10 bg-surface-raised/80 p-5">
      <BookmarkToggle
        kind="instructor"
        targetId={item.targetId}
        initialActive
        nextPath={nextPath}
        variant="ribbon"
      />
      <div className="flex items-center gap-3 pr-6">
        <span
          aria-hidden="true"
          className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(140deg,#A855F7_0%,#4C1D95_100%)] text-base font-extrabold text-white"
        >
          {initials(item.title)}
        </span>
        <div className="min-w-0">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-ink-primary">
            <Link href={`/instructors/${item.targetId}`} className="truncate hover:underline">
              {item.title}
            </Link>
            <VerifiedIcon />
          </h3>
          {item.headline && <p className="mt-0.5 line-clamp-2 text-xs text-ink-secondary">{item.headline}</p>}
        </div>
      </div>
      <p className="mt-3 text-[11px] text-ink-muted">Saved {formatDate(item.createdAt)}</p>
      <Link
        href={`/instructors/${item.targetId}`}
        className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-full bg-violet-accent px-4 py-2 text-[11px] font-bold text-white transition-colors hover:bg-violet-accent/85"
      >
        View Profile
        <span aria-hidden="true">→</span>
      </Link>
    </article>
  );
}

function ArticleCard({ item, nextPath }: { item: ArticleBookmark; nextPath: string }) {
  return (
    <article className="relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface-raised/80">
      <BookmarkToggle kind="article" targetId={item.targetId} initialActive nextPath={nextPath} variant="ribbon" />
      <div className="relative aspect-video w-full overflow-hidden bg-category-practical/25">
        {item.image.startsWith('http') ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.image} alt="" className="h-full w-full object-cover" />
        ) : item.image ? (
          <Image src={item.image} alt="" fill sizes="(min-width: 1280px) 22rem, 92vw" className="object-cover" />
        ) : null}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-[11px] text-ink-muted">{formatBlogDate(item.date)}</p>
        <h3 className="mt-1 text-sm font-bold leading-snug text-ink-primary">
          <Link href={`/blog/${item.targetId}`} className="hover:underline">
            {item.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-secondary">{item.excerpt}</p>
        <Link
          href={`/blog/${item.targetId}`}
          className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-full bg-violet-accent px-4 py-2 text-[11px] font-bold text-white transition-colors hover:bg-violet-accent/85"
        >
          Read Article
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
  );
}

export default async function MyBookmarksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/my-bookmarks');

  const query = await searchParams;
  const rawKind = first(query.kind);
  const kind: KindFilter =
    rawKind === 'courses' || rawKind === 'instructors' || rawKind === 'articles' ? rawKind : 'all';
  const rawSort = first(query.sort);
  const sort = SORT_OPTIONS.some((option) => option.value === rawSort) ? rawSort : 'newest';
  const rawPage = Number.parseInt(first(query.page), 10);
  const requestedPage = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

  const items = await listMyBookmarks(actor.id);

  const counts = {
    all: items.length,
    courses: items.filter((item) => item.kind === 'course').length,
    instructors: items.filter((item) => item.kind === 'instructor').length,
    articles: items.filter((item) => item.kind === 'article').length,
  };

  const sorted = [...items];
  if (sort === 'oldest') sorted.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  else if (sort === 'title') sorted.sort((a, b) => a.title.localeCompare(b.title));
  else sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const filtered = kind === 'all' ? sorted : sorted.filter((item) => item.kind === KIND_OF[kind]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const from = filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, filtered.length);
  const currentPath = bookmarksHref(kind, sort, page);

  const tabs: { value: KindFilter; label: string; icon: ReactNode }[] = [
    {
      value: 'all',
      label: 'All Bookmarks',
      icon: (
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M6.5 4h11a1 1 0 0 1 1 1v15l-6.5-4-6.5 4V5a1 1 0 0 1 1-1Z" />
        </svg>
      ),
    },
    {
      value: 'courses',
      label: 'Courses',
      icon: (
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5" fill="currentColor">
          <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-1.5 5.2 6 3.8-6 3.8V8.2Z" />
        </svg>
      ),
    },
    {
      value: 'instructors',
      label: 'Instructors',
      icon: (
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.9">
          <circle cx="9" cy="8.5" r="3" />
          <path strokeLinecap="round" d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.8a3 3 0 0 1 0 5.4M17.5 19a5 5 0 0 0-3-4.6" />
        </svg>
      ),
    },
    {
      value: 'articles',
      label: 'Articles',
      icon: (
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path strokeLinecap="round" strokeLinejoin="round" d="M7 3.5h7l3.5 3.5V20a.5.5 0 0 1-.5.5H7a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5Z" />
          <path strokeLinecap="round" d="M10 11h4m-4 3h4m-4 3h2" />
        </svg>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 sm:py-8">
      <section
        aria-label="My bookmarks"
        className="relative overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(115deg,#0D0F1D_0%,#1C1038_45%,#3B1D7A_100%)]"
      >
        <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-[32%] sm:block">
          <Image
            src="/images/bookmarks-hero.jpg"
            alt=""
            fill
            priority
            sizes="(min-width: 640px) 32vw, 92vw"
            className="object-cover object-left opacity-95 [mask-image:linear-gradient(to_right,black_55%,transparent_100%)]"
          />
        </div>
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-5 p-6 sm:p-8 sm:pl-[34%]">
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              My <span className="text-[#FBBF24]">Bookmarks</span>
            </h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-white/80">
              Quick access to your favorite courses.
            </p>
          </div>
          <Link
            href="/courses"
            className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#A855F7_0%,#6D28D9_100%)] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-black/25 transition-transform duration-200 hover:-translate-y-0.5"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="8.5" />
              <path strokeLinecap="round" strokeLinejoin="round" d="m14.5 9.5-1.3 3.7-3.7 1.3 1.3-3.7 3.7-1.3Z" />
            </svg>
            Browse Courses
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Bookmark filters" className="flex flex-wrap items-center gap-2">
          {tabs.map((tab) => {
            const active = kind === tab.value;
            return (
              <Link
                key={tab.value}
                href={bookmarksHref(tab.value, sort, 1)}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-violet-accent bg-[linear-gradient(120deg,#A855F7_0%,#6D28D9_100%)] text-white'
                    : 'border-white/10 bg-surface-raised/70 text-ink-secondary hover:border-white/25 hover:text-ink-primary'
                }`}
              >
                {tab.icon}
                {tab.label} ({counts[tab.value]})
              </Link>
            );
          })}
        </nav>
        <SortSelect
          key={sort}
          value={sort}
          options={SORT_OPTIONS}
          basePath="/my-bookmarks"
          params={kind !== 'all' ? { kind } : {}}
          label="bookmarks-sort"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-surface-line p-8 text-center">
          <p className="text-sm font-semibold">
            {items.length === 0 ? 'No bookmarks yet' : 'No bookmarks in this tab'}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">
            {items.length === 0
              ? 'Save a course, an instructor or an article and it appears here.'
              : 'Try another tab, or browse courses to save more.'}
          </p>
          <Link href="/courses" className="btn-primary mt-5">
            Browse Courses
          </Link>
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {pageItems.map((item) => (
            <li key={item.id} className="flex">
              {item.kind === 'course' ? (
                <div className="flex w-full [&>article]:w-full">
                  <CourseCard item={item} nextPath={currentPath} />
                </div>
              ) : item.kind === 'instructor' ? (
                <div className="flex w-full [&>article]:w-full">
                  <InstructorCard item={item} nextPath={currentPath} />
                </div>
              ) : (
                <div className="flex w-full [&>article]:w-full">
                  <ArticleCard item={item} nextPath={currentPath} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
        <p className="flex items-center gap-2 text-xs text-ink-secondary">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 text-violet-accent" fill="currentColor">
            <path d="M6.5 4h11a1 1 0 0 1 1 1v15l-6.5-4-6.5 4V5a1 1 0 0 1 1-1Z" />
          </svg>
          Showing {from}–{to} of {filtered.length} bookmarked {filtered.length === 1 ? 'item' : 'items'}
        </p>
        {totalPages > 1 && (
          <nav aria-label="Bookmark pages" className="flex items-center gap-2">
            {page > 1 ? (
              <Link
                href={bookmarksHref(kind, sort, page - 1)}
                aria-label="Previous page"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 text-ink-secondary hover:border-white/35 hover:text-ink-primary"
              >
                <span aria-hidden="true">‹</span>
              </Link>
            ) : (
              <span
                aria-hidden="true"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-ink-muted"
              >
                ‹
              </span>
            )}
            {Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => (
              <Link
                key={number}
                href={bookmarksHref(kind, sort, number)}
                aria-current={number === page ? 'page' : undefined}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold ${
                  number === page
                    ? 'bg-violet-accent text-white'
                    : 'border border-white/15 text-ink-secondary hover:border-white/35 hover:text-ink-primary'
                }`}
              >
                {number}
              </Link>
            ))}
            {page < totalPages ? (
              <Link
                href={bookmarksHref(kind, sort, page + 1)}
                aria-label="Next page"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 text-ink-secondary hover:border-white/35 hover:text-ink-primary"
              >
                <span aria-hidden="true">›</span>
              </Link>
            ) : (
              <span
                aria-hidden="true"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-ink-muted"
              >
                ›
              </span>
            )}
          </nav>
        )}
      </div>
    </div>
  );
}
