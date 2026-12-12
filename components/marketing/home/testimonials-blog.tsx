import Image from 'next/image';
import Link from 'next/link';
import { formatPostDate, listPosts } from '@/lib/content/posts';

/**
 * Testimonial and blog strip (Product Owner redesign, 12 December 2026).
 *
 * The three cards come from `lib/content/posts.ts` and open the real posts under `/blog`. The quote
 * is still placeholder copy: no learner has written a testimonial yet, so it is not attributed to a
 * real account.
 */
export function HomeTestimonials({ learnerImage = '/images/home-learner-thumbs-up.png' }: { learnerImage?: string }) {
  const posts = listPosts().slice(0, 3);

  return (
    <section className="mx-auto max-w-page px-5 py-14 sm:px-8">
      <div className="grid gap-10 lg:grid-cols-[0.85fr_1fr] lg:items-start">
        <div className="relative flex items-end justify-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-8 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(124,58,237,0.40)_0%,rgba(10,10,15,0)_70%)]"
          />
          {/* Transparent PNG: the page surface is the background, so no card edge shows. */}
          <Image
            src={learnerImage}
            alt="A learner giving a thumbs up"
            width={880}
            height={1184}
            sizes="(min-width: 1024px) 32vw, 80vw"
            className="relative h-auto w-full max-w-md"
          />
        </div>

        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ember-from">
            <span aria-hidden="true" className="inline-block h-0.5 w-6 rounded bg-ember-from" />
            What Our Students Say
          </p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Trusted by Learners Worldwide</h2>

          <figure className="mt-5 rounded-2xl border border-white/10 bg-surface-raised p-6">
            <span aria-hidden="true" className="block font-serif text-4xl leading-none text-ember-from">
              &ldquo;
            </span>
            <blockquote className="mt-2 text-sm leading-relaxed text-ink-secondary">
              SkillNation has completely transformed my career. The courses are amazing and the support
              is top-notch!
            </blockquote>
            <figcaption className="mt-4 flex items-center gap-3">
              <span
                aria-hidden="true"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-tile-pink text-xs font-bold text-white"
              >
                AY
              </span>
              <span>
                <span className="block text-sm font-semibold text-ink-primary">A SkillNation learner</span>
                <span className="block text-xs text-ink-muted">Quote awaiting the learner&rsquo;s permission</span>
              </span>
            </figcaption>
            <div aria-hidden="true" className="mt-5 flex items-center justify-center gap-2">
              <span className="h-2 w-2 rounded-full bg-ember-from" />
              <span className="h-2 w-2 rounded-full bg-white/20" />
              <span className="h-2 w-2 rounded-full bg-white/20" />
            </div>
          </figure>
        </div>
      </div>

      <div id="insights" className="mt-16 scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ember-from">
              <span aria-hidden="true" className="inline-block h-0.5 w-6 rounded bg-ember-from" />
              Latest from Our Blog
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Educational Insights</h2>
          </div>
          <Link href="/blog" className="text-sm font-semibold text-ember-from hover:underline">
            View all posts
          </Link>
        </div>

        <ul className="mt-6 grid gap-5 sm:grid-cols-3">
          {posts.map((post) => (
            <li key={post.slug} className="overflow-hidden rounded-2xl border border-white/10 bg-surface-raised">
              <Link href={`/blog/${post.slug}`} className="group block">
                <Image
                  src={post.image}
                  alt={post.imageAlt}
                  width={1392}
                  height={752}
                  sizes="(min-width: 640px) 30vw, 92vw"
                  className="h-44 w-full object-cover"
                />
                <div className="p-4">
                  <p className="text-sm font-semibold leading-snug text-ink-primary group-hover:text-ember-from">
                    {post.title}
                  </p>
                  <p className="mt-2 text-xs text-ink-muted">
                    <time dateTime={post.date}>{formatPostDate(post.date)}</time>
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
