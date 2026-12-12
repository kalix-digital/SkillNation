import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { getSiteUrl } from '@/lib/site-url';
import { formatPostDate, listPosts, readingMinutes } from '@/lib/content/posts';

/**
 * Blog index (`SN-WEB-001` O4: there was no blog).
 *
 * The posts are typed content in `lib/content/posts.ts`; there is no blog table yet. The page stays
 * static, so it costs nothing per visit and needs no database read.
 */
export const metadata: Metadata = {
  title: 'Blog',
  description:
    'Study guides, career advice and notes on online learning from SkillNation. Practical articles you can use this week.',
  alternates: { canonical: `${getSiteUrl()}/blog` },
  openGraph: {
    title: 'SkillNation Blog',
    description:
      'Study guides, career advice and notes on online learning from SkillNation.',
    url: `${getSiteUrl()}/blog`,
    type: 'website',
  },
};

export default function BlogIndexPage() {
  const posts = listPosts();

  return (
    <main className="mx-auto max-w-page px-5 py-12 sm:px-8">
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ember-from">
        <span aria-hidden="true" className="inline-block h-0.5 w-6 rounded bg-ember-from" />
        Insights
      </p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Educational Insights</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-secondary">
        Guides for learning well and building a career. Every article is free to read.
      </p>

      <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post) => (
          <li key={post.slug} className="flex">
            <article className="flex w-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface-raised">
              <Link href={`/blog/${post.slug}`} className="block">
                <Image
                  src={post.image}
                  alt={post.imageAlt}
                  width={1392}
                  height={752}
                  sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
                  className="h-44 w-full object-cover"
                />
              </Link>
              <div className="flex flex-1 flex-col p-5">
                <p className="text-xs text-ink-muted">
                  <time dateTime={post.date}>{formatPostDate(post.date)}</time>
                  <span aria-hidden="true"> · </span>
                  {readingMinutes(post)} min read
                </p>
                <h2 className="mt-2 text-base font-semibold leading-snug text-ink-primary">
                  <Link href={`/blog/${post.slug}`} className="hover:text-ember-from">
                    {post.title}
                  </Link>
                </h2>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-secondary">{post.excerpt}</p>
                <Link
                  href={`/blog/${post.slug}`}
                  className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-ember-from"
                >
                  Read post
                  <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
                  </svg>
                  <span className="sr-only">: {post.title}</span>
                </Link>
              </div>
            </article>
          </li>
        ))}
      </ul>
    </main>
  );
}
