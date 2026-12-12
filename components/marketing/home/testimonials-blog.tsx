import Image from 'next/image';

/**
 * Testimonial and blog strip (Product Owner redesign, 12 December 2026).
 *
 * Both halves are placeholders, and they are marked as such here so nobody mistakes them for
 * evidence:
 * - the quote is the mock's copy; no learner has written a testimonial yet, so it is not attributed
 *   to a real account;
 * - the site has no blog (`SN-WEB-001` O4), so the three cards are static copy and are not links.
 * Replace both halves when the Product Owner supplies a real quote and the posts exist.
 */
const POSTS = [
  {
    title: '5 AI Tools Every Student Should Know',
    date: 'Dec 10, 2026',
    image: '/images/blog-ai-tools.jpg',
    alt: 'Students working on laptops together in a classroom',
  },
  {
    title: 'How to Build a Successful Career in Tech',
    date: 'Dec 8, 2026',
    image: '/images/blog-career-tech.jpg',
    alt: 'Two professionals reviewing code at a desk',
  },
  {
    title: 'The Future of Online Learning in 2027',
    date: 'Dec 5, 2026',
    image: '/images/blog-future-learning.jpg',
    alt: 'A learner studying online with a laptop and notebook',
  },
] as const;

export function HomeTestimonials({ learnerImage = '/images/home-learner-thumbs-up.png' }: { learnerImage?: string }) {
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
        </div>

        <ul className="mt-6 grid gap-5 sm:grid-cols-3">
          {POSTS.map((post) => (
            <li key={post.title} className="overflow-hidden rounded-2xl border border-white/10 bg-surface-raised">
              <Image
                src={post.image}
                alt={post.alt}
                width={1392}
                height={752}
                sizes="(min-width: 640px) 30vw, 92vw"
                className="h-44 w-full object-cover"
              />
              <div className="p-4">
                <p className="text-sm font-semibold leading-snug text-ink-primary">{post.title}</p>
                <p className="mt-2 text-xs text-ink-muted">{post.date}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
