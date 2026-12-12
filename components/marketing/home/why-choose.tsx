import Link from 'next/link';

/**
 * "Why Choose SkillNation?" (Product Owner redesign, 12 December 2026).
 *
 * The four promises are the ones the product actually keeps: a purchased or free enrolment keeps its
 * lessons (SN-FS-CM-F16), instructors are reviewed before their first course goes live, lesson
 * completion feeds the learner's progress, and support answers through the contact form. No 24/7
 * claim, because no support hours are specified.
 */
const FEATURES = [
  {
    title: 'Lifetime Access',
    detail: 'Learn at your own pace.',
    icon: 'infinity',
  },
  {
    title: 'Expert Instructors',
    detail: 'Reviewed before they teach.',
    icon: 'people',
  },
  {
    title: 'Verified Accounts',
    detail: 'Showcase your skills.',
    icon: 'shield',
  },
  {
    title: 'Human Support',
    detail: "We're here to help.",
    icon: 'headset',
  },
] as const;

function FeatureIcon({ name }: { name: string }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    'aria-hidden': true,
  } as const;
  if (name === 'people') {
    return (
      <svg {...common} className="h-6 w-6">
        <circle cx="9" cy="9" r="3" />
        <path strokeLinecap="round" d="M3.5 19a5.5 5.5 0 0 1 11 0M16 6.5a3 3 0 0 1 0 5.8M17.5 19a5 5 0 0 0-3-4.6" />
      </svg>
    );
  }
  if (name === 'shield') {
    return (
      <svg {...common} className="h-6 w-6">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v5.5c0 4.3-2.9 7.6-7 9.5-4.1-1.9-7-5.2-7-9.5V6Z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="m9 12 2 2 4-4" />
      </svg>
    );
  }
  if (name === 'headset') {
    return (
      <svg {...common} className="h-6 w-6">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 14v-2a8 8 0 0 1 16 0v2" />
        <rect x="3" y="13" width="4" height="6" rx="2" />
        <rect x="17" y="13" width="4" height="6" rx="2" />
      </svg>
    );
  }
  return (
    <svg {...common} className="h-6 w-6">
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 15c-2.2 0-4-1.8-4-4s1.8-4 4-4c3.6 0 4.4 8 8 8 2.2 0 4-1.8 4-4s-1.8-4-4-4c-3.6 0-4.4 8-8 8Z" />
    </svg>
  );
}

export function HomeWhyChoose() {
  return (
    <section className="mx-auto max-w-page px-5 py-14 sm:px-8">
      <div className="grid gap-10 rounded-3xl border border-white/10 bg-surface-raised/70 p-7 sm:p-10 lg:grid-cols-[0.9fr_1.3fr] lg:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-ember-from">Why Choose SkillNation?</p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Learn Without Limits</h2>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-secondary">
            Get access to high-quality courses, expert instructors, and a supportive community to help
            you achieve more.
          </p>
          <Link
            href="/register"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-ember-gradient px-6 py-3 text-sm font-semibold text-surface-base"
          >
            Join Now
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </Link>
        </div>

        <ul className="grid grid-cols-2 gap-5 lg:grid-cols-4">
          {FEATURES.map((feature) => (
            <li key={feature.title} className="text-center">
              <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-violet-accent/15 text-violet-accent">
                <FeatureIcon name={feature.icon} />
              </span>
              <p className="mt-3 text-sm font-semibold text-ink-primary">{feature.title}</p>
              <p className="mt-1 text-xs leading-snug text-ink-muted">{feature.detail}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
