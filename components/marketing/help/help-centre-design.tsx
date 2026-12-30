import Image from 'next/image';
import Link from 'next/link';
import { FAQ_CATEGORIES, FAQ_ITEM_COUNT, POPULAR_ARTICLES, findFaqItem } from './faq-content';
import { ArrowIcon, ChevronIcon, HelpIcon, MailIcon, SearchIcon } from './icons';

/**
 * `/help` — the help centre, drawn to the Product Owner's mock of 14 December 2026.
 *
 * Each card and each article points at a real answer on `/faq`, so the page has no dead links and
 * no figure that is not the real number of answers behind it. The cut-out figure is a transparent
 * PNG, so the page surface shows behind it.
 */

const QUICK_HELP = [
  {
    icon: 'general' as const,
    tone: 'bg-tile-violet',
    title: 'Read the FAQs',
    body: `${FAQ_ITEM_COUNT} written answers about learning, payments, teaching and your account.`,
    href: '/faq',
    cta: 'Open the FAQ',
  },
  {
    icon: 'others' as const,
    tone: 'bg-tile-orange',
    title: 'Contact Support',
    body: 'Send a message with your question. Every message gets a reference ID.',
    href: '/contact',
    cta: 'Write to us',
  },
  {
    icon: 'teach' as const,
    tone: 'bg-tile-blue',
    title: 'Teach on ednori',
    body: 'Keep 75% of the net course price and publish courses that pass moderation.',
    href: '/teach',
    cta: 'Become an instructor',
  },
];

export function HelpCentreDesign() {
  const articles = POPULAR_ARTICLES.map((id) => findFaqItem(id)).filter(
    (entry): entry is NonNullable<ReturnType<typeof findFaqItem>> => entry !== null,
  );

  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-white/5 bg-[radial-gradient(120%_120%_at_80%_0%,rgba(124,58,237,0.24)_0%,rgba(10,10,15,0)_58%)]">
        <div className="relative mx-auto grid max-w-page items-center gap-8 px-5 pb-8 pt-8 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-6 lg:pb-10">
          <div className="relative z-10">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
              <Link href="/" className="hover:text-ink-primary">
                Home
              </Link>
              <span aria-hidden="true" className="text-ink-muted">
                ›
              </span>
              <span className="text-ink-primary">Help Centre</span>
            </nav>

            <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-violet-accent/15 px-4 py-1.5 text-xs font-semibold text-violet-accent">
              <span aria-hidden="true">
                <HelpIcon name="general" className="h-4 w-4" />
              </span>
              Help Centre
            </p>

            <h1 className="mt-4 text-[2.7rem] font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-6xl lg:text-[3.9rem]">
              How Can We
              <br />
              <span className="bg-headline-accent bg-clip-text text-transparent">Help You?</span>
            </h1>

            <p className="mt-5 max-w-lg text-base leading-relaxed text-ink-secondary sm:text-lg">
              Find the answer yourself in {FAQ_ITEM_COUNT} written answers, or send your question to the
              support team. Learning, payments, teaching and your account are all covered.
            </p>

            <form action="/faq" method="get" className="mt-6 max-w-lg" role="search">
              <label htmlFor="help-search" className="sr-only">
                Search help answers
              </label>
              <div className="flex items-center gap-2 rounded-full border border-white/15 bg-surface-raised/80 p-1.5 pl-5 focus-within:border-violet-accent/60">
                <SearchIcon className="h-5 w-5 shrink-0 text-ink-muted" />
                <input
                  id="help-search"
                  name="q"
                  type="search"
                  placeholder="Search for answers…"
                  className="min-w-0 flex-1 bg-transparent py-2 text-sm text-ink-primary outline-none placeholder:text-ink-muted"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-full bg-ember-gradient px-5 py-2.5 text-sm font-bold text-surface-base"
                >
                  Search
                </button>
              </div>
            </form>
          </div>

          {/* Hero image: shown on tablet and desktop, hidden on phones. */}
          <div className="relative mx-auto hidden h-[22rem] w-full max-w-lg items-end justify-center sm:h-[26rem] md:flex lg:h-[29rem] lg:max-w-none xl:h-[31rem]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 h-[21rem] w-[21rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[conic-gradient(from_200deg,rgba(124,58,237,0.9),rgba(176,30,143,0.75),rgba(255,122,24,0.9),rgba(124,58,237,0.9))] opacity-70 blur-[2px] sm:h-[25rem] sm:w-[25rem] lg:h-[27rem] lg:w-[27rem]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 h-[18rem] w-[18rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_50%_40%,rgba(20,16,32,0.55),rgba(10,10,15,0.85))] sm:h-[22rem] sm:w-[22rem] lg:h-[24rem] lg:w-[24rem]"
            />

            {/* A cut-out PNG, so the page surface shows behind the support agent. */}
            <Image
              src="/images/help-hero.png"
              alt="A smiling support agent wearing a headset"
              width={587}
              height={1000}
              priority
              sizes="(min-width: 1024px) 42vw, 90vw"
              className="relative h-full w-auto object-contain object-bottom"
            />

            <div className="absolute bottom-6 left-0 flex items-center gap-3 rounded-2xl rounded-bl-md border border-white/10 bg-surface-raised/95 px-4 py-3 shadow-xl shadow-black/40">
              <span aria-hidden="true" className="text-[#FF9A3D]">
                <MailIcon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-bold text-ink-primary">We reply in 2 days</p>
                <p className="text-[0.7rem] text-ink-secondary">Support inbox</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quick help */}
      <section aria-label="Ways to get help" className="mx-auto max-w-page px-5 pt-8 sm:px-8">
        <ul className="grid gap-4 sm:grid-cols-3">
          {QUICK_HELP.map((card) => (
            <li key={card.title} className="flex flex-col rounded-2xl border border-white/10 bg-surface-raised/80 p-5">
              <span
                aria-hidden="true"
                className={`inline-flex h-12 w-12 items-center justify-center rounded-full text-white shadow-lg shadow-black/25 ${card.tone}`}
              >
                <HelpIcon name={card.icon} className="h-5 w-5" />
              </span>
              <h2 className="mt-4 text-base font-bold text-ink-primary">{card.title}</h2>
              <p className="mt-1 flex-1 text-sm leading-relaxed text-ink-secondary">{card.body}</p>
              <Link
                href={card.href}
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#FF9A3D] hover:underline"
              >
                {card.cta}
                <ArrowIcon className="h-3.5 w-3.5" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Categories and articles */}
      <div className="mx-auto grid max-w-page gap-6 px-5 py-8 sm:px-8 lg:grid-cols-[1.6fr_1fr] lg:items-start">
        <div className="space-y-8">
          <section aria-labelledby="browse-categories">
            <h2 id="browse-categories" className="text-xl font-extrabold tracking-tight sm:text-2xl">
              Browse by Category
            </h2>
            <p className="mt-2 text-sm text-ink-secondary">Pick a topic to see its answers.</p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {FAQ_CATEGORIES.map((category) => (
                <li key={category.id}>
                  <Link
                    href={`/faq#${category.id}`}
                    className="group flex h-full items-start gap-3 rounded-2xl border border-white/10 bg-surface-raised/80 p-4 transition-colors hover:border-white/25"
                  >
                    <span
                      aria-hidden="true"
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-accent/15 text-violet-accent"
                    >
                      <HelpIcon name={category.icon} className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-ink-primary">{category.title}</span>
                        <span className="rounded-full bg-surface-overlay px-2 py-0.5 text-xs text-ink-muted">
                          {category.items.length}
                        </span>
                      </span>
                      <span className="mt-1 block text-xs leading-relaxed text-ink-secondary">
                        {category.description}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="popular-articles">
            <h2 id="popular-articles" className="text-xl font-extrabold tracking-tight sm:text-2xl">
              Popular Help Articles
            </h2>
            <ul className="mt-4 divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-surface-raised/80">
              {articles.map(({ item, category }) => (
                <li key={item.id}>
                  <Link
                    href={`/faq#${item.id}`}
                    className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-surface-overlay/40"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-ink-primary">{item.question}</span>
                      <span className="mt-0.5 block text-xs text-ink-muted">{category.title}</span>
                    </span>
                    <ChevronIcon className="h-4 w-4 shrink-0 text-ink-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside aria-labelledby="need-more-help" className="space-y-5">
          <div className="rounded-2xl border border-white/10 bg-surface-raised/80 p-6">
            <h2 id="need-more-help" className="text-lg font-bold tracking-tight text-ink-primary">
              Need More Help?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              If no answer fits, send your question to the support team. Include the course name and the
              email address on your account, so we can find your records.
            </p>
            <Link
              href="/contact"
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-ember-gradient px-5 py-3 text-sm font-bold text-surface-base"
            >
              Contact Support
              <ArrowIcon />
            </Link>
            <p className="mt-4 text-xs leading-relaxed text-ink-muted">
              We aim to reply within two business days. Please do not send passwords or payment details.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-surface-raised/80 p-6">
            <h2 className="text-lg font-bold tracking-tight text-ink-primary">Policies</h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/refunds" className="text-ink-secondary hover:text-ink-primary hover:underline">
                  Refund policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="text-ink-secondary hover:text-ink-primary hover:underline">
                  Terms of service
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="text-ink-secondary hover:text-ink-primary hover:underline">
                  Privacy policy
                </Link>
              </li>
            </ul>
          </div>
        </aside>
      </div>

      {/* Closing band */}
      <section aria-labelledby="help-cta" className="mx-auto max-w-page px-5 pb-10 sm:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-newsletter p-6 sm:p-8">
          <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-48 w-48 rounded-full bg-white/10" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-white/10" />
          <div className="relative flex flex-wrap items-center justify-between gap-5">
            <div>
              <h2 id="help-cta" className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Can&apos;t Find What You Need?
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/85">
                The FAQs answer most questions. For everything else, the support team reads every message.
              </p>
            </div>
            <Link
              href="/faq"
              className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-surface-base/30 px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-surface-base/50"
            >
              Browse the FAQs
              <ArrowIcon />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
