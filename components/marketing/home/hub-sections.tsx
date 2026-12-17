import Link from 'next/link';
import type { BlogCard } from '@/modules/blog';
import { formatBlogDate } from '@/modules/blog';
import type { Academy } from '@/modules/catalogue';
import type { Tool } from '@/modules/tools';
import { toolCategoryLabel } from '@/modules/tools';

function SectionHeading({
  eyebrow,
  title,
  href,
  linkLabel,
}: {
  eyebrow: string;
  title: string;
  href: string;
  linkLabel: string;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ember-from">
          <span aria-hidden="true" className="inline-block h-0.5 w-6 rounded bg-ember-from" />
          {eyebrow}
        </p>
        <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h2>
      </div>
      <Link href={href} className="rounded-full border border-white/20 px-5 py-2 text-sm font-medium text-ink-primary hover:border-white/40">
        {linkLabel}
      </Link>
    </div>
  );
}

export function HomeAcademies({ academies }: { academies: Academy[] }) {
  if (academies.length === 0) return null;
  return (
    <section id="academies" className="mx-auto max-w-page scroll-mt-24 px-5 py-12 sm:px-8">
      <SectionHeading eyebrow="Explore" title="Featured academies" href="/academies" linkLabel="View all academies" />
      <ul className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {academies.slice(0, 6).map((academy) => (
          <li key={academy.id}>
            <Link href={`/academies/${academy.slug}`} className="flex h-full flex-col rounded-2xl border border-white/10 bg-surface-raised p-5 transition-colors hover:border-violet-accent/50">
              <h3 className="text-base font-bold text-ink-primary">{academy.name}</h3>
              {academy.tagline && <p className="mt-1 text-sm text-ink-secondary">{academy.tagline}</p>}
              <p className="mt-auto pt-4 text-xs text-ink-muted">
                {academy.courseCount} {academy.courseCount === 1 ? 'course' : 'courses'} · {academy.categoryCount}{' '}
                {academy.categoryCount === 1 ? 'category' : 'categories'}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function HomeTools({ tools }: { tools: Tool[] }) {
  if (tools.length === 0) return null;
  return (
    <section id="tools" className="mx-auto max-w-page scroll-mt-24 px-5 py-12 sm:px-8">
      <SectionHeading eyebrow="Free Tools" title="Popular free tools" href="/tools" linkLabel="View all tools" />
      <ul className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {tools.slice(0, 4).map((tool) => (
          <li key={tool.id}>
            <Link href={`/tools/${tool.slug}`} className="flex h-full flex-col rounded-2xl border border-white/10 bg-surface-raised p-5 transition-colors hover:border-violet-accent/50">
              <p className="text-[11px] uppercase tracking-wide text-ink-muted">{toolCategoryLabel(tool.categoryKey)}</p>
              <h3 className="mt-1 text-base font-bold text-ink-primary">{tool.name}</h3>
              <p className="mt-2 line-clamp-3 text-sm text-ink-secondary">{tool.summary}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Cover({ post }: { post: BlogCard }) {
  if (!post.coverUrl) {
    return <div className="flex h-44 w-full items-center justify-center bg-surface-overlay text-xs text-ink-muted">No cover image</div>;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={post.coverUrl} alt={post.coverImageAlt ?? post.title} className="h-44 w-full object-cover" loading="lazy" />
  );
}

export function HomeLatestArticles({ posts }: { posts: BlogCard[] }) {
  if (posts.length === 0) return null;
  return (
    <section id="insights" className="mx-auto max-w-page scroll-mt-24 px-5 py-12 sm:px-8">
      <SectionHeading eyebrow="Insights" title="Latest articles" href="/blog" linkLabel="View all posts" />
      <ul className="mt-7 grid gap-5 sm:grid-cols-3">
        {posts.slice(0, 3).map((post) => (
          <li key={post.id} className="overflow-hidden rounded-2xl border border-white/10 bg-surface-raised">
            <Link href={`/blog/${post.slug}`} className="group block">
              <Cover post={post} />
              <div className="p-4">
                <p className="text-sm font-semibold leading-snug text-ink-primary group-hover:text-ember-from">{post.title}</p>
                <p className="mt-2 text-xs text-ink-muted">
                  {post.publishedAt && <time dateTime={post.publishedAt}>{formatBlogDate(post.publishedAt)}</time>}
                  {post.authorDisplayName && <span> · {post.authorDisplayName}</span>}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function HomeExploreCta() {
  return (
    <section className="mx-auto max-w-page px-5 py-12 sm:px-8">
      <div className="flex flex-col items-start gap-6 rounded-3xl border border-white/10 bg-surface-raised p-7 sm:p-9 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Ready to start?</h2>
          <p className="mt-2 max-w-xl text-sm text-ink-secondary">
            Learn a practical skill with a course, or share your knowledge and teach on SkillNation.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/courses" className="btn-primary inline-flex">Start Learning</Link>
          <Link href="/teach" className="btn-ghost inline-flex">Teach on SkillNation</Link>
        </div>
      </div>
    </section>
  );
}

export function HomeLibraryTeaser({ resources }: { resources: { id: string; slug: string; title: string; summary: string }[] }) {
  if (resources.length === 0) return null;
  return (
    <section className="mx-auto max-w-page px-5 py-12 sm:px-8">
      <SectionHeading eyebrow="Knowledge Library" title="Free resources" href="/library" linkLabel="Browse the Library" />
      <ul className="mt-7 grid gap-5 sm:grid-cols-3">
        {resources.slice(0, 3).map((resource) => (
          <li key={resource.id}>
            <Link href={`/library/${resource.slug}`} className="flex h-full flex-col rounded-2xl border border-white/10 bg-surface-raised p-5 hover:border-violet-accent/50">
              <span className="text-base font-bold text-ink-primary">{resource.title}</span>
              <span className="mt-2 line-clamp-3 text-sm text-ink-secondary">{resource.summary}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
