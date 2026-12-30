import Image from 'next/image';
import Link from 'next/link';

/**
 * The designed teach page: the Product Owner's mock of 14 December 2026.
 *
 * The mock shows an application form inside the right-hand card, with name, email, phone, expertise
 * and a short bio. The real application (SN-FS-IM-F01, SN-API-040) is a signed-in surface at
 * `/instructor/apply`: it needs a verified account, and it asks for 1–5 areas of expertise, a
 * biography of 80–2,000 characters, up to five portfolio links, an identity reference and the
 * agreement consent. Submitting from a public page would either bypass that gate or duplicate the
 * write path, so the card keeps the mock's shape and lists the fields the form asks for, with the
 * button that opens it. No value is invented: the commission, the response time and the requirements
 * are the ones the suite and the settings define.
 */

const BENEFITS = [
  {
    icon: 'money' as const,
    tone: 'bg-tile-violet',
    title: 'Earn Great Income',
    body: 'Keep 75% of the net course price on every sale. The platform keeps 25%, and the rate in force at the sale is the one stored with it.',
  },
  {
    icon: 'people' as const,
    tone: 'bg-tile-orange',
    title: 'Reach Learners',
    body: 'Share your knowledge with a global audience, in the categories you know best.',
  },
  {
    icon: 'chart' as const,
    tone: 'bg-tile-green',
    title: 'Grow Your Brand',
    body: 'An approved instructor gets a public profile with a headline, expertise and every published course.',
  },
  {
    icon: 'shield' as const,
    tone: 'bg-tile-blue',
    title: 'Full Support',
    body: 'Moderation, payments and support sit behind every course, and the team answers every message.',
  },
];

const STEPS = [
  {
    title: 'Fill the Form',
    body: 'Share your areas of expertise, your biography and a reference we can check.',
  },
  {
    title: 'Review Process',
    body: 'A moderator reads it. We aim to answer within five business days.',
  },
  {
    title: 'Get Approved',
    body: 'Approved instructors can author courses and start publishing.',
  },
];

const FORM_FIELDS = [
  {
    icon: 'grid' as const,
    label: 'Areas of expertise',
    hint: 'Between one and five. Pick from the list or add your own.',
  },
  {
    icon: 'pen' as const,
    label: 'Biography',
    hint: '80 to 2,000 characters: what you teach and how you teach it.',
  },
  {
    icon: 'link' as const,
    label: 'Portfolio links',
    hint: 'Optional, up to five. Each one needs http:// or https://.',
  },
  {
    icon: 'badge' as const,
    label: 'Identity reference',
    hint: 'A professional profile URL or a reference we can check. No documents are uploaded.',
  },
  {
    icon: 'check' as const,
    label: 'Instructor Agreement',
    hint: 'Accepted before the form sends, with the commission terms above.',
  },
];

function ArrowIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  );
}

function BenefitIcon({ name }: { name: 'money' | 'people' | 'chart' | 'shield' }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    'aria-hidden': true,
    className: 'h-6 w-6',
  } as const;

  if (name === 'people') {
    return (
      <svg {...common}>
        <circle cx="9" cy="8.5" r="3" />
        <path strokeLinecap="round" d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.8a3 3 0 0 1 0 5.4M17.5 19a5 5 0 0 0-3-4.6" />
      </svg>
    );
  }
  if (name === 'chart') {
    return (
      <svg {...common}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 19h16" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 19V11M12 19V6M16.5 19v-5.5" />
      </svg>
    );
  }
  if (name === 'shield') {
    return (
      <svg {...common}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3 5 6v5.5c0 4.2 2.9 7.4 7 9.5 4.1-2.1 7-5.3 7-9.5V6Z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="m8.8 12 2.2 2.2 4.2-4.4" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v18M15.5 7.2c0-1.5-1.6-2.2-3.5-2.2s-3.5.8-3.5 2.7c0 2.2 2.2 2.7 3.7 3 2.1.5 3.8 1.1 3.8 3.2 0 2-1.8 3-4 3s-4-.9-4-2.7" />
    </svg>
  );
}

function FieldIcon({ name }: { name: 'grid' | 'pen' | 'link' | 'badge' | 'check' }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    'aria-hidden': true,
    className: 'h-4 w-4',
  } as const;

  if (name === 'grid') {
    return (
      <svg {...common}>
        <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
        <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
        <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
      </svg>
    );
  }
  if (name === 'pen') {
    return (
      <svg {...common}>
        <path strokeLinecap="round" strokeLinejoin="round" d="m4 20 1-4 11-11 3 3-11 11Z" />
        <path strokeLinecap="round" d="m14 7 3 3" />
      </svg>
    );
  }
  if (name === 'link') {
    return (
      <svg {...common}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M10 13.8a3.8 3.8 0 0 0 5.4 0l2.2-2.2a3.8 3.8 0 0 0-5.4-5.4l-1 1" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M14 10.2a3.8 3.8 0 0 0-5.4 0l-2.2 2.2a3.8 3.8 0 0 0 5.4 5.4l1-1" />
      </svg>
    );
  }
  if (name === 'badge') {
    return (
      <svg {...common}>
        <circle cx="12" cy="9.5" r="3.2" />
        <path strokeLinecap="round" d="M7.5 19.5a4.8 4.8 0 0 1 9 0" />
        <circle cx="12" cy="12" r="9" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="9" />
      <path strokeLinecap="round" strokeLinejoin="round" d="m8 12.3 2.6 2.6L16 9.5" />
    </svg>
  );
}

export function TeachDesign() {
  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-white/5 bg-[radial-gradient(120%_120%_at_80%_0%,rgba(124,58,237,0.24)_0%,rgba(10,10,15,0)_58%)]">
        <div className="relative mx-auto grid max-w-page items-center gap-8 px-5 pb-8 pt-8 sm:px-8 lg:grid-cols-[1.02fr_1fr] lg:gap-6 lg:pb-10">
          <div className="relative z-10">
            <p className="inline-flex items-center gap-2 rounded-full bg-violet-accent/15 px-4 py-1.5 text-xs font-semibold text-violet-accent">
              <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="9" cy="8.5" r="3" />
                <path strokeLinecap="round" d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.8a3 3 0 0 1 0 5.4M17.5 19a5 5 0 0 0-3-4.6" />
              </svg>
              Share Your Knowledge
            </p>

            <h1 className=      "mt-4 text-[2.7rem] font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-6xl lg:text-[3.9rem]">
              Become an
              <br />
              <span className="bg-headline-accent bg-clip-text text-transparent">Instructor</span>
            </h1>

            <p className="mt-5 max-w-lg text-base leading-relaxed text-ink-secondary sm:text-lg">
              Join ednori and turn your knowledge, skills and experience into income. Create and
              sell online courses, inspire learners worldwide, and grow your professional brand.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
              <Link
                href="/instructor/apply"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-ember-gradient px-7 py-3.5 text-sm font-bold text-surface-base shadow-lg shadow-ember-to/20 transition-transform hover:-translate-y-0.5"
              >
                Apply Now
                <ArrowIcon />
              </Link>
              <Link
                href="#process"
                className="inline-flex items-center justify-start gap-3 self-start text-sm font-semibold text-ink-primary sm:justify-center"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25">
                  <svg viewBox="0 0 24 24" className="ml-0.5 h-4 w-4" aria-hidden="true" fill="currentColor">
                    <path d="M8 5.5v13l11-6.5z" />
                  </svg>
                </span>
                How It Works
              </Link>
            </div>
          </div>

          {/* Hero image: shown on tablet and desktop, hidden on phones. */}
          <div className="relative mx-auto hidden h-[23rem] w-full max-w-lg items-end justify-center sm:h-[27rem] md:flex lg:max-w-none lg:h-[30rem] xl:h-[33rem]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 h-[22rem] w-[22rem] -translate-x-1/2 -translate-y-1/2 rounded-full sm:h-[26rem] sm:w-[26rem] lg:h-[28rem] lg:w-[28rem] bg-[conic-gradient(from_200deg,rgba(124,58,237,0.9),rgba(176,30,143,0.75),rgba(255,122,24,0.9),rgba(124,58,237,0.9))] opacity-70 blur-[2px]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 h-[19rem] w-[19rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_50%_40%,rgba(20,16,32,0.55),rgba(10,10,15,0.85))] sm:h-[23rem] sm:w-[23rem] lg:h-[25rem] lg:w-[25rem]"
            />

            {/* A cut-out PNG, so the page surface shows behind the instructor. */}
            <Image
              src="/images/teach-hero.png"
              alt="A smiling instructor holding an open laptop"
              width={734}
              height={1096}
              priority
              sizes="(min-width: 1024px) 44vw, 90vw"
              className="relative h-full w-auto object-contain object-bottom"
            />

            <div className="absolute bottom-8 left-0 top-auto flex items-center gap-3 rounded-2xl sm:bottom-auto sm:top-6 border border-white/10 bg-surface-raised/95 px-4 py-3 shadow-xl shadow-black/40 sm:top-8">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-ember-gradient text-surface-base">
                <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 19h16M7.5 19v-5M12 19V6M16.5 19v-8" />
                </svg>
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-ink-primary">Keep 75%</p>
                <p className="text-[0.7rem] text-ink-secondary">Commission on every sale</p>
              </div>
            </div>

            <p
              aria-hidden="true"
              className="absolute -top-2 right-0 -rotate-6 font-script text-[1.5rem] font-bold leading-[0.95] text-ink-primary drop-shadow-[0_2px_10px_rgba(10,10,15,0.85)] sm:text-[1.8rem]"
            >
              Teach.
              <br />
              Inspire.
              <br />
              <span className="bg-headline-accent bg-clip-text text-transparent">Earn.</span>
            </p>
          </div>
        </div>
      </section>

      {/* Benefits, process and application */}
      <div className="mx-auto grid max-w-page gap-8 px-5 py-10 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:items-start lg:gap-7">
        <div>
          <h2 className="flex items-center gap-3 text-xl font-extrabold tracking-tight sm:text-2xl">
            <span aria-hidden="true" className="text-[#F7C948]">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor">
                <path d="m12 2.6 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5 6.1 20.6l1.2-6.5L2.5 9.5l6.6-.9Z" />
              </svg>
            </span>
            Why Teach on ednori?
          </h2>

          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {BENEFITS.map((benefit) => (
              <li
                key={benefit.title}
                className="flex items-start gap-4 rounded-2xl border border-white/10 bg-surface-raised/80 p-5"
              >
                <span
                  aria-hidden="true"
                  className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white shadow-lg shadow-black/25 ${benefit.tone}`}
                >
                  <BenefitIcon name={benefit.icon} />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-ink-primary">{benefit.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">{benefit.body}</p>
                </div>
              </li>
            ))}
          </ul>

          <section aria-labelledby="process" id="process" className="mt-10 scroll-mt-24">
            <h2 className="flex items-center gap-3 text-xl font-extrabold tracking-tight sm:text-2xl">
              <span aria-hidden="true" className="text-ember-to">
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor">
                  <path d="M13.5 2 4 13.5h6L9.5 22 20 10.5h-6.5Z" />
                </svg>
              </span>
              Simple Application Process
            </h2>

            <ol className="mt-5 space-y-4">
              {STEPS.map((step, index) => (
                <li key={step.title} className="relative flex gap-4">
                  {index < STEPS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="absolute left-[1.05rem] top-9 h-[calc(100%-0.5rem)] w-px bg-white/15"
                    />
                  )}
                  <span className="relative z-10 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tile-violet text-sm font-bold text-white">
                    {index + 1}
                  </span>
                  <div className="min-w-0 pb-1">
                    <h3 className="text-sm font-bold text-ink-primary">{step.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Application card */}
        <section
          aria-labelledby="application"
          className="rounded-2xl border border-white/10 bg-surface-raised/80 p-6 sm:p-7"
        >
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-tile-violet text-white shadow-lg shadow-black/25"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                <circle cx="9" cy="8" r="3.4" />
                <path d="M2.8 20a6.2 6.2 0 0 1 12.4 0Zm13-5.6a5.4 5.4 0 0 1 5.4 5.6h-4.3a7.9 7.9 0 0 0-1.9-4.9 3.3 3.3 0 0 1 .8-.7ZM16.5 4.4a3.2 3.2 0 0 1 0 6.2 3.2 3.2 0 0 1 0-6.2Z" />
              </svg>
            </span>
            <div>
              <h2 id="application" className="text-xl font-extrabold tracking-tight text-ink-primary">
                Instructor Application
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
                The form asks for the following. Sign in with a verified account, then fill it out.
              </p>
            </div>
          </div>

          <ul className="mt-5 divide-y divide-white/5">
            {FORM_FIELDS.map((field) => (
              <li key={field.label} className="flex items-start gap-3 py-3.5">
                <span className="mt-0.5 text-violet-accent">
                  <FieldIcon name={field.icon} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink-primary">
                    {field.label} <span aria-hidden="true" className="text-ember-to">*</span>
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">{field.hint}</p>
                </div>
              </li>
            ))}
          </ul>

          <Link
            href="/instructor/apply"
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-ember-gradient px-6 py-3.5 text-sm font-bold text-surface-base shadow-lg shadow-ember-to/20 transition-transform hover:-translate-y-0.5"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="currentColor">
              <path d="M21.4 3.1 2.9 10.2c-.9.3-.9 1.5.1 1.7l4.6 1.3 1.8 5.3c.3.9 1.4 1.1 1.9.3l2.3-3.3 4.6 3.3c.7.5 1.7.1 1.9-.7l3-13.9c.2-.9-.7-1.6-1.7-1.1Z" />
            </svg>
            Start Application
            <ArrowIcon />
          </Link>

          <p className="mt-3 text-center text-xs text-ink-muted">
            The form needs a signed-in account with a verified email.{' '}
            <Link href="/instructor" className="font-semibold text-[#FF9A3D] hover:underline">
              Already applied? Check your status
            </Link>
          </p>

          <p className="mt-4 rounded-xl border border-white/10 bg-surface-overlay/50 px-4 py-3 text-xs leading-relaxed text-ink-secondary">
            Earnings become available after the 7-day settlement period. You can ask for a withdrawal
            from ₦5,000 by bank transfer, and the finance team reviews each request before it is paid.
          </p>
        </section>
      </div>

      {/* Closing call to action */}
      <section aria-labelledby="teach-cta" className="mx-auto max-w-page px-5 pb-10 sm:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-newsletter p-6 sm:p-8">
          <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-48 w-48 rounded-full bg-white/10" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-white/10" />
          <div className="relative flex flex-wrap items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <span className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-white sm:inline-flex">
                <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 4h8v4.5a4 4 0 0 1-8 0Z" />
                  <path strokeLinecap="round" d="M8 5.5H5.5V7A3.5 3.5 0 0 0 8 10.4M16 5.5h2.5V7A3.5 3.5 0 0 1 16 10.4M12 12.5V17M9 20h6" />
                </svg>
              </span>
              <div>
                <h2 id="teach-cta" className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  Ready to Share{' '}
                  <span className="bg-[linear-gradient(95deg,#FFD8A8_0%,#FFB86B_50%,#FFE9A8_100%)] bg-clip-text text-transparent">
                    Your Knowledge?
                  </span>
                </h2>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/85">
                  Create an account, verify your email, and apply to teach on ednori today.
                </p>
              </div>
            </div>
            <Link
              href="/instructor/apply"
              className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-surface-base/30 px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-surface-base/50"
            >
              Apply Now
              <ArrowIcon />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
