import Link from 'next/link';

/**
 * Home FAQ (Product Owner redesign, 12 December 2026).
 *
 * Every answer states what the product does today. Certificates are issued by courses that turn
 * them on (P8-47); enrolled learners can review a course and save bookmarks (P8-48). Native
 * `<details>` keeps it working with no JavaScript and no focus trap.
 */
const QUESTIONS = [
  {
    question: 'Is SkillNation free to join?',
    answer:
      'Yes. An account is free, and free courses can be started straight away. A paid course shows its price on the card and on its page.',
  },
  {
    question: 'Can I get a certificate?',
    answer:
      'Some courses offer a certificate. When you complete one, it appears under My Certificates, with a certificate ID anyone can verify.',
  },
  {
    question: 'How do referrals work?',
    answer:
      'Share your referral link and your invited friends are tracked against your account. The referral rules are explained on the Help page.',
  },
  {
    question: 'How do I teach on SkillNation?',
    answer:
      'Apply to teach, complete your instructor profile, and submit a course for review. Approved instructors author courses and earn from them.',
  },
] as const;

export function HomeFaq() {
  return (
    <section id="faq" className="mx-auto max-w-page scroll-mt-24 px-5 py-14 sm:px-8">
      <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ember-from">
            <span aria-hidden="true" className="inline-block h-0.5 w-6 rounded bg-ember-from" />
            Frequently Asked Questions
          </p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Have Any Questions?</h2>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-secondary">
            Find quick answers to common questions about SkillNation, or{' '}
            <Link href="/contact" className="text-violet-accent hover:underline">
              contact support
            </Link>
            .
          </p>
        </div>

        <div className="space-y-3">
          {QUESTIONS.map((item) => (
            <details
              key={item.question}
              className="group rounded-xl border border-white/10 bg-surface-raised px-5 py-4 [&_summary::-webkit-details-marker]:hidden"
            >
              <summary className="flex cursor-pointer items-center justify-between gap-4 text-sm font-semibold text-ink-primary">
                {item.question}
                <span aria-hidden="true" className="relative h-4 w-4 shrink-0">
                  <span className="absolute left-0 top-1/2 h-0.5 w-4 -translate-y-1/2 rounded bg-ember-from" />
                  <span className="absolute left-1/2 top-0 h-4 w-0.5 -translate-x-1/2 rounded bg-ember-from transition-transform group-open:scale-y-0" />
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-ink-secondary">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
