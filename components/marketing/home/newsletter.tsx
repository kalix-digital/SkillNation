/**
 * Newsletter banner (Product Owner redesign, 12 December 2026).
 *
 * There is no newsletter list and no endpoint for one, and building one silently would mean storing
 * addresses without the consent text and unsubscribe path the spec requires. The form therefore
 * hands the visitor to the contact page, which already reaches the support inbox, instead of
 * pretending to subscribe them.
 */
export function HomeNewsletter() {
  return (
    <section className="mx-auto max-w-page px-5 pb-4 pt-10 sm:px-8">
      <div className="flex flex-col items-start gap-6 rounded-3xl bg-newsletter p-6 sm:p-8 lg:flex-row lg:items-center">
        <div className="flex items-center gap-4">
          <span aria-hidden="true" className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
              <path strokeLinecap="round" strokeLinejoin="round" d="m4 7 8 6 8-6" />
            </svg>
          </span>
          <div>
            <h2 className="text-xl font-extrabold text-white">Subscribe to Our Newsletter</h2>
            <p className="mt-1 text-sm text-white/85">
              Get the latest courses, articles and updates delivered to your inbox.
            </p>
          </div>
        </div>

        <form
          action="/contact"
          method="get"
          className="ml-auto flex w-full flex-col gap-3 sm:flex-row lg:w-auto"
        >
          <input type="hidden" name="topic" value="newsletter" />
          <label htmlFor="newsletter-email" className="sr-only">
            Your email address
          </label>
          <input
            id="newsletter-email"
            type="email"
            name="email"
            required
            placeholder="Enter your email address..."
            className="w-full rounded-full border border-white/30 bg-white px-5 py-3 text-sm text-surface-base placeholder:text-ink-muted sm:w-72"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-ember-gradient px-6 py-3 text-sm font-semibold text-surface-base"
          >
            Subscribe
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </button>
        </form>
      </div>
    </section>
  );
}
