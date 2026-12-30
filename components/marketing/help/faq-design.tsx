import Image from 'next/image';
import Link from 'next/link';
import { FAQ_ITEM_COUNT } from './faq-content';
import { FaqBrowser } from './faq-browser';
import { ArrowIcon, HelpIcon } from './icons';

/**
 * `/faq` — the FAQ page, drawn to the Product Owner's mock of 14 December 2026.
 *
 * The mock shows a search field, a category list with counts and an accordion of answers beside a
 * cut-out figure. The counts are the real number of answers each category holds, and the figure is
 * a transparent PNG, so the page surface shows behind it like the other marketing pages.
 */
export function FaqDesign({ query = '' }: { query?: string }) {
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
              <Link href="/help" className="hover:text-ink-primary">
                Help Centre
              </Link>
              <span aria-hidden="true" className="text-ink-muted">
                ›
              </span>
              <span className="text-ink-primary">FAQ</span>
            </nav>

            <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-violet-accent/15 px-4 py-1.5 text-xs font-semibold text-violet-accent">
              <span aria-hidden="true">
                <HelpIcon name="general" className="h-4 w-4" />
              </span>
              We&apos;re Here to Help
            </p>

            <h1 className="mt-4 text-[2.7rem] font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-6xl lg:text-[3.9rem]">
              Frequently Asked
              <br />
              <span className="bg-headline-accent bg-clip-text text-transparent">Questions</span>
            </h1>

            <p className="mt-5 max-w-lg text-base leading-relaxed text-ink-secondary sm:text-lg">
              {FAQ_ITEM_COUNT} clear answers about learning, payments, teaching and your account. Search for
              a word, or pick a category to narrow the list.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="#answers"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-ember-gradient px-6 py-3.5 text-sm font-bold text-surface-base shadow-lg shadow-ember-to/20 transition-transform hover:-translate-y-0.5"
              >
                Browse Answers
                <ArrowIcon />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-surface-raised/60 px-6 py-3.5 text-sm font-bold text-ink-primary transition-colors hover:border-white/30"
              >
                Ask Support
              </Link>
            </div>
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

            {/* A cut-out PNG, so the page surface shows behind the figure. */}
            <Image
              src="/images/faq-hero.png"
              alt="A smiling man in a purple hoodie pointing to the FAQ search"
              width={536}
              height={1000}
              priority
              sizes="(min-width: 1024px) 42vw, 90vw"
              className="relative h-full w-auto object-contain object-bottom"
            />

            <div className="absolute left-0 top-2 flex items-center gap-3 rounded-2xl border border-white/10 bg-surface-raised/95 px-4 py-3 shadow-xl shadow-black/40 sm:top-6">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-violet-accent text-lg font-black text-white">
                ?
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-ink-primary">FAQ</p>
                <p className="text-[0.7rem] text-ink-secondary">{FAQ_ITEM_COUNT} answers</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Answers */}
      <section id="answers" className="mx-auto max-w-page scroll-mt-24 px-5 py-10 sm:px-8">
        <FaqBrowser initialQuery={query} />
      </section>

      {/* Closing band */}
      <section aria-labelledby="faq-cta" className="mx-auto max-w-page px-5 pb-10 sm:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-newsletter p-6 sm:p-8">
          <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-48 w-48 rounded-full bg-white/10" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-white/10" />
          <div className="relative flex flex-wrap items-center justify-between gap-5">
            <div>
              <h2 id="faq-cta" className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Still Have a Question?
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/85">
                Send it to the support team. Every message gets a reference ID, and we aim to reply within
                two business days.
              </p>
            </div>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-surface-base/30 px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-surface-base/50"
            >
              Contact Support
              <ArrowIcon />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
