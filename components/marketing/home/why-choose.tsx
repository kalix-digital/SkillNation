import Link from 'next/link';

/**
 * "Why Choose ednori Academy?" and the instructor banner (home redesign, 29 December 2026).
 *
 * The four cards describe what every course on ednori carries; they make no count or rating claim.
 */
function FeatureGlyph({ name }: { name: 'play' | 'people' | 'check' | 'headset' }) {
  const common = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, 'aria-hidden': true } as const;
  if (name === 'play') {
    return (
      <svg {...common} className="h-6 w-6">
        <rect x="3" y="4" width="18" height="12" rx="3" />
        <path strokeLinecap="round" strokeLinejoin="round" d="m10.5 8 3.5 2-3.5 2Z" />
        <path strokeLinecap="round" d="M8 20h8" />
      </svg>
    );
  }
  if (name === 'people') {
    return (
      <svg {...common} className="h-6 w-6">
        <circle cx="9" cy="8" r="3.2" />
        <path strokeLinecap="round" d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" />
        <path strokeLinecap="round" d="M16 5.4a3.2 3.2 0 0 1 0 6.2M17.5 14.4c1.8.6 2.7 2.2 3 4.6" />
      </svg>
    );
  }
  if (name === 'check') {
    return (
      <svg {...common} className="h-6 w-6">
        <circle cx="12" cy="12" r="9" />
        <path strokeLinecap="round" strokeLinejoin="round" d="m8 12.3 2.7 2.7L16 9.5" />
      </svg>
    );
  }
  return (
    <svg {...common} className="h-6 w-6">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 14v-2a8 8 0 0 1 16 0v2" />
      <rect x="3" y="13" width="4" height="6" rx="2" />
      <rect x="17" y="13" width="4" height="6" rx="2" />
      <path strokeLinecap="round" d="M20 19c0 1.7-1.3 3-3 3h-2" />
    </svg>
  );
}

const FEATURES = [
  {
    icon: 'play' as const,
    tone: 'bg-violet-accent/20 text-violet-accent',
    title: 'Lifetime Access',
    text: 'Learn at your own pace, anytime.',
  },
  {
    icon: 'people' as const,
    tone: 'bg-emerald-400/15 text-emerald-300',
    title: 'Expert Instructors',
    text: 'Learn from industry professionals.',
  },
  {
    icon: 'check' as const,
    tone: 'bg-ember-from/20 text-ember-from',
    title: 'Verified Certificates',
    text: 'Showcase your skills.',
  },
  {
    icon: 'headset' as const,
    tone: 'bg-sky-400/15 text-sky-300',
    title: 'Learner Support',
    text: "We're here to help you along the way.",
  },
];

export function HomeWhyChoose() {
  return (
    <section aria-labelledby="why-choose" className="mx-auto max-w-page px-5 py-12 sm:px-8">
      <div className="grid items-center gap-8 lg:grid-cols-[0.9fr_1.6fr] lg:gap-10">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ember-from">
            <span aria-hidden="true" className="inline-block h-0.5 w-6 rounded bg-ember-from" />
            Why Choose ednori Academy?
          </p>
          <h2 id="why-choose" className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Learn Without Limits
          </h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-secondary">
            Get access to high-quality courses, expert instructors, and a supportive community to
            help you achieve more.
          </p>
          <Link href="/register" className="btn-primary mt-6 inline-flex gap-2">
            Join Now
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </Link>
        </div>

        <ul className="grid gap-4 sm:grid-cols-2">
          {FEATURES.map((feature) => (
            <li
              key={feature.title}
              className="flex items-start gap-4 rounded-2xl border border-white/10 bg-surface-raised p-5"
            >
              <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${feature.tone}`}>
                <FeatureGlyph name={feature.icon} />
              </span>
              <span>
                <span className="block text-base font-bold text-ink-primary">{feature.title}</span>
                <span className="mt-1 block text-sm leading-relaxed text-ink-secondary">{feature.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function HomeInstructorBanner() {
  return (
    <section className="mx-auto max-w-page px-5 pb-4 pt-6 sm:px-8">
      <div className="flex flex-col items-start gap-5 rounded-2xl bg-newsletter px-6 py-6 shadow-xl shadow-black/25 sm:flex-row sm:items-center sm:gap-6 sm:px-8 sm:py-7">
        <span
          aria-hidden="true"
          className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-surface-base/25 text-white"
        >
          <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="1.7">
            <path strokeLinejoin="round" d="m2.5 9 9.5-4 9.5 4-9.5 4Z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M6.5 11.2V16c0 1.7 2.5 3 5.5 3s5.5-1.3 5.5-3v-4.8M21.5 9v5" />
          </svg>
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">Become an Instructor</h2>
          <p className="mt-1 text-sm leading-relaxed text-white/85">
            Share your knowledge, inspire learners and earn money.
          </p>
        </div>
        <Link
          href="/teach"
          className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-surface-base shadow-lg shadow-black/20 transition-transform hover:-translate-y-0.5"
        >
          Apply Now
          <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
          </svg>
        </Link>
      </div>
    </section>
  );
}
