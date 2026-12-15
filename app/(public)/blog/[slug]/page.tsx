import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BookmarkToggle } from '@/components/bookmarks/bookmark-toggle';
import { getSiteUrl } from '@/lib/site-url';
import { formatPostDate, getPost, listPosts, readingMinutes, POSTS } from '@/lib/content/posts';

/**
 * Blog post (`SN-WEB-001` O4).
 *
 * Posts come from `lib/content/posts.ts`. They are fixed content, so every post is built as static
 * HTML and an unknown slug is a 404 on the build, not a database read per visit.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return POSTS.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) {
    return { title: 'Post not found', robots: { index: false, follow: false } };
  }

  const url = `${getSiteUrl()}/blog/${post.slug}`;
  return {
    title: post.title,
    description: post.excerpt,
    alternates: { canonical: url },
    openGraph: {
      title: post.title,
      description: post.excerpt,
      url,
      type: 'article',
      publishedTime: post.date,
      images: [{ url: `${getSiteUrl()}${post.image}`, alt: post.imageAlt }],
    },
  };
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  const others = listPosts().filter((item) => item.slug !== post.slug);

  return (
    <main className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
      <nav aria-label="Breadcrumb" className="text-sm text-ink-muted">
        <Link href="/blog" className="hover:text-ink-primary">
          Blog
        </Link>
        <span aria-hidden="true"> / </span>
        <span className="text-ink-secondary">{post.title}</span>
      </nav>

      <article className="mt-6">
        <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{post.title}</h1>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-ink-muted">
            <time dateTime={post.date}>{formatPostDate(post.date)}</time>
            <span aria-hidden="true"> · </span>
            {readingMinutes(post)} min read
          </p>
          {/* The post is static, so the button reads the learner's saved state after mount. */}
          <BookmarkToggle
            kind="article"
            targetId={post.slug}
            nextPath={`/blog/${post.slug}`}
            label="Save article"
          />
        </div>

        <Image
          src={post.image}
          alt={post.imageAlt}
          width={1392}
          height={752}
          priority
          sizes="(min-width: 768px) 768px, 92vw"
          className="mt-6 h-auto w-full rounded-2xl border border-white/10 object-cover"
        />

        <p className="mt-6 text-base leading-relaxed text-ink-secondary">{post.excerpt}</p>

        {post.sections.map((section, index) => (
          <section key={section.heading ?? `section-${index}`} className="mt-8">
            {section.heading && (
              <h2 className="text-lg font-bold tracking-tight text-ink-primary">{section.heading}</h2>
            )}
            {section.paragraphs?.map((paragraph) => (
              <p key={paragraph.slice(0, 40)} className="mt-3 text-sm leading-relaxed text-ink-secondary">
                {paragraph}
              </p>
            ))}
            {section.list && (
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-secondary">
                {section.list.map((item) => (
                  <li key={item.slice(0, 40)}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </article>

      <aside className="mt-12 rounded-2xl border border-white/10 bg-surface-raised p-6">
        <h2 className="text-lg font-bold tracking-tight">Learn the skill, not just the idea</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          Browse SkillNation courses and start with a course that ends in something you can show.
        </p>
        <Link href="/courses" className="btn-primary mt-4">
          Browse courses
        </Link>
      </aside>

      {others.length > 0 && (
        <section aria-labelledby="more-posts" className="mt-12">
          <h2 id="more-posts" className="text-lg font-bold tracking-tight">
            More posts
          </h2>
          <ul className="mt-4 space-y-3">
            {others.map((item) => (
              <li key={item.slug} className="rounded-xl border border-white/10 bg-surface-raised p-4">
                <Link href={`/blog/${item.slug}`} className="text-sm font-semibold hover:text-ember-from">
                  {item.title}
                </Link>
                <p className="mt-1 text-xs text-ink-muted">
                  <time dateTime={item.date}>{formatPostDate(item.date)}</time>
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link href="/blog" className="mt-10 inline-flex items-center gap-2 text-sm font-semibold text-ember-from">
        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 12H5m6 6-6-6 6-6" />
        </svg>
        All posts
      </Link>
    </main>
  );
}
