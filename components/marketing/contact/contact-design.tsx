import Link from 'next/link';
import { ContactForm } from '@/components/contact/contact-form';

/**
 * The designed contact page: the Product Owner's mock of 13 December 2026.
 *
 * The mock shows a phone number, a street address in Lagos, a live-chat widget, business hours, a
 * map tile and five social icons. SkillNation has none of those: no phone line, no published
 * address, no chat feature and no social accounts (the footer omits them for the same reason). So the
 * page keeps the mock's shape — hero, support strip, form, side panel, closing band — with the
 * channels that exist: the support inbox, the help centre and the form itself.
 *
 * The hero photograph could not be made for this page, so the hero carries the mock's decoration
 * (the gradient disc, the chat bubbles and the script line) and no invented face.
 */

const QUICK_LINKS = [
  { href: '/help', label: 'Help centre and FAQs' },
  { href: '/refunds', label: 'Refund policy' },
  { href: '/terms', label: 'Terms & conditions' },
  { href: '/teach', label: 'Teach on SkillNation' },
] as const;

function ArrowIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  );
}

function ChannelIcon({ name }: { name: 'mail' | 'help' | 'message' }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    'aria-hidden': true,
    className: 'h-6 w-6',
  } as const;

  if (name === 'mail') {
    return (
      <svg {...common}>
        <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
        <path strokeLinecap="round" strokeLinejoin="round" d="m4 7 8 6 8-6" />
      </svg>
    );
  }
  if (name === 'help') {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path strokeLinecap="round" d="M9.6 9.3a2.5 2.5 0 1 1 3.9 2.1c-.9.6-1.5 1.2-1.5 2.2" />
        <path strokeLinecap="round" d="M12 16.8h.01" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M20.5 12a8 8 0 0 1-8 8H4.5l2-3.2A8 8 0 1 1 20.5 12Z" />
      <path strokeLinecap="round" d="M8.5 11.5h7M8.5 15h4" />
    </svg>
  );
}

export function ContactDesign({ resourceSlug = '' }: { resourceSlug?: string }) {
  const mailbox = process.env.SUPPORT_EMAIL?.trim();

  const channels = [
    mailbox
      ? {
          key: 'mail' as const,
          icon: 'mail' as const,
          tone: 'bg-tile-orange',
          title: 'Email Us',
          body: (
            <a href={`mailto:${mailbox}`} className="break-all font-semibold text-[#FF9A3D] hover:underline">
              {mailbox}
            </a>
          ),
          note: 'We reply within 2 business days.',
        }
      : {
          key: 'mail' as const,
          icon: 'message' as const,
          tone: 'bg-tile-orange',
          title: 'Write to Us',
          body: <span className="text-ink-secondary">Use the form on this page.</span>,
          note: 'It reaches the support team directly.',
        },
    {
      key: 'help' as const,
      icon: 'help' as const,
      tone: 'bg-tile-violet',
      title: 'Help Centre',
      body: (
        <Link href="/help" className="font-semibold text-ink-primary hover:underline">
          Answers to common questions
        </Link>
      ),
      note: 'Courses, payments, certificates and more.',
    },
    {
      key: 'message' as const,
      icon: 'message' as const,
      tone: 'bg-tile-blue',
      title: 'Send a Message',
      body: (
        <Link href="#send-message" className="font-semibold text-ink-primary hover:underline">
          Tell us what you need
        </Link>
      ),
      note: 'Every message gets a reference ID.',
    },
  ];

  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-white/5 bg-[radial-gradient(120%_120%_at_85%_0%,rgba(124,58,237,0.22)_0%,rgba(10,10,15,0)_55%)]">
        <div className="relative mx-auto grid max-w-page items-center gap-8 px-5 pb-10 pt-8 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-6 lg:pb-12">
          <div className="relative z-10">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
              <Link href="/" className="hover:text-ink-primary">
                Home
              </Link>
              <span aria-hidden="true" className="text-ink-muted">
                ›
              </span>
              <span className="text-ink-primary">Contact Us</span>
            </nav>

            <span className="mt-4 inline-flex rounded-full bg-violet-accent/20 px-3 py-1 text-xs font-bold uppercase tracking-wide text-violet-accent">
              Get in Touch
            </span>
            <h1 className="mt-3 text-[2.6rem] font-extrabold leading-[1.03] tracking-[-0.03em] sm:text-6xl lg:text-[4rem]">
              Contact{' '}
              <span className="bg-headline-accent bg-clip-text text-transparent">Us</span>
            </h1>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-ink-secondary sm:text-lg">
              We&apos;re here to help! Reach out to us for any questions, support, or feedback. Our team is
              always ready to assist you.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="#send-message"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-ember-gradient px-6 py-3.5 text-sm font-bold text-surface-base shadow-lg shadow-ember-to/20 transition-transform hover:-translate-y-0.5"
              >
                Send Us a Message
                <ArrowIcon />
              </Link>
              <Link
                href="/help"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-surface-raised/60 px-6 py-3.5 text-sm font-bold text-ink-primary transition-colors hover:border-white/30"
              >
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/40">
                  <svg viewBox="0 0 24 24" className="h-3 w-3" aria-hidden="true" fill="currentColor">
                    <path d="M9 7.5v9l7.5-4.5Z" />
                  </svg>
                </span>
                Visit Help Centre
              </Link>
            </div>
          </div>

          {/* The mock's photograph is replaced by its decoration: the disc, the bubbles and the script line. */}
          <div className="relative mx-auto h-64 w-full max-w-md sm:h-80 lg:h-[24rem]">
            <div
              aria-hidden="true"
              className="absolute left-1/2 top-1/2 h-[19rem] w-[19rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[conic-gradient(from_210deg,rgba(124,58,237,0.85),rgba(176,30,143,0.7),rgba(255,122,24,0.85),rgba(124,58,237,0.85))] opacity-80 blur-[2px] sm:h-[21rem] sm:w-[21rem]"
            />
            <div
              aria-hidden="true"
              className="absolute left-1/2 top-1/2 flex h-[17rem] w-[17rem] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[radial-gradient(circle_at_50%_35%,rgba(24,20,38,0.65),rgba(10,10,15,0.9))] sm:h-[19rem] sm:w-[19rem]"
            >
              <svg viewBox="0 0 24 24" className="h-24 w-24 text-white/85" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 14v-2a8 8 0 0 1 16 0v2" />
                <rect x="2.5" y="13" width="4.5" height="7" rx="2.2" />
                <rect x="17" y="13" width="4.5" height="7" rx="2.2" />
                <path strokeLinecap="round" d="M17 20v.5a2.5 2.5 0 0 1-2.5 2.5H12" />
              </svg>
            </div>

            <p
              aria-hidden="true"
              className="absolute right-0 top-0 -rotate-6 font-script text-[1.5rem] font-bold leading-[0.95] text-ink-primary drop-shadow-[0_2px_10px_rgba(10,10,15,0.8)] sm:text-[1.8rem]"
            >
              We&apos;re
              <br />
              Always
              <br />
              <span className="bg-headline-accent bg-clip-text text-transparent">Here!</span>
            </p>

            <span
              aria-hidden="true"
              className="absolute bottom-6 left-0 inline-flex h-14 w-16 items-center justify-center rounded-2xl rounded-bl-md bg-violet-accent text-white shadow-xl shadow-black/30 sm:h-16 sm:w-20"
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden="true">
                <circle cx="7" cy="12" r="1.8" />
                <circle cx="12" cy="12" r="1.8" />
                <circle cx="17" cy="12" r="1.8" />
              </svg>
            </span>
            <span
              aria-hidden="true"
              className="absolute left-6 top-8 h-4 w-4 rounded-full bg-ember-to shadow-lg shadow-ember-to/40"
            />
            <span
              aria-hidden="true"
              className="absolute bottom-16 right-2 h-6 w-6 rounded-full bg-violet-accent/70"
            />
          </div>
        </div>
      </section>

      {/* Support channels */}
      <section aria-label="Ways to reach us" className="mx-auto max-w-page px-5 pt-8 sm:px-8">
        <ul className="grid gap-4 sm:grid-cols-3">
          {channels.map((channel) => (
            <li
              key={channel.key}
              className="flex items-start gap-4 rounded-2xl border border-white/10 bg-surface-raised/80 p-5"
            >
              <span
                aria-hidden="true"
                className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white shadow-lg shadow-black/25 ${channel.tone}`}
              >
                <ChannelIcon name={channel.icon} />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-ink-primary">{channel.title}</h2>
                <p className="mt-1 text-sm">{channel.body}</p>
                <p className="mt-1 text-xs text-ink-muted">{channel.note}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Form and side panel */}
      <div className="mx-auto grid max-w-page gap-6 px-5 py-8 sm:px-8 lg:grid-cols-[1.6fr_1fr] lg:items-start">
        <section aria-labelledby="send-message">
          <ContactForm reportSlug={resourceSlug} />
        </section>

        <aside aria-labelledby="quick-answers" className="space-y-5">
          <div className="rounded-2xl border border-white/10 bg-surface-raised/80 p-6">
            <h2 id="quick-answers" className="text-lg font-bold tracking-tight text-ink-primary">
              Quick Answers
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Many questions are already answered in writing.
            </p>
            <ul className="mt-4 space-y-2.5">
              {QUICK_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-surface-overlay/50 px-4 py-3 text-sm text-ink-secondary transition-colors hover:border-white/25 hover:text-ink-primary"
                  >
                    {link.label}
                    <ArrowIcon className="h-3.5 w-3.5 shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-white/10 bg-surface-raised/80 p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-ink-primary">
              <span aria-hidden="true" className="text-ember-to">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <circle cx="12" cy="12" r="9" />
                  <path strokeLinecap="round" d="M12 7.5V12l3 2" />
                </svg>
              </span>
              Response Time
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              We aim to reply within 2 business days. Your message gets a reference ID, so you can quote it
              when you follow up.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
              For account, payment or lesson access problems, include the course name and the email address
              on your account.
            </p>
          </div>
        </aside>
      </div>

      {/* Closing call to action */}
      <section aria-labelledby="contact-cta" className="mx-auto max-w-page px-5 pb-10 sm:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-newsletter p-6 sm:p-8">
          <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-48 w-48 rounded-full bg-white/10" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-white/10" />
          <div className="relative flex flex-wrap items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <span className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-white sm:inline-flex">
                <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 9.5 12 5l9 4.5-9 4.5Z" />
                  <path strokeLinecap="round" d="M7 11.6V16c0 1.7 2.2 3 5 3s5-1.3 5-3v-4.4" />
                  <path strokeLinecap="round" d="M21 9.5V15" />
                </svg>
              </span>
              <div>
                <h2 id="contact-cta" className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  Have a Question?{' '}
                  <span className="bg-[linear-gradient(95deg,#FFD8A8_0%,#FFB86B_50%,#FFE9A8_100%)] bg-clip-text text-transparent">
                    We&apos;re Here to Help!
                  </span>
                </h2>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/85">
                  Explore our help centre, check the FAQs, or reach out to our support team.
                </p>
              </div>
            </div>
            <Link
              href="/help"
              className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-surface-base/30 px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-surface-base/50"
            >
              Visit Help Centre
              <ArrowIcon />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
