import Link from 'next/link';

/** Teach landing (SN-UIS-001 §7, SN-UJ-005): value proposition, commission, requirements, CTA. */
export const metadata = {
  title: 'Teach on SkillNation',
};

const REQUIREMENTS = [
  'A verified SkillNation account.',
  'At least one area of expertise, up to five.',
  'A biography of 80–2,000 characters that tells learners what you teach and how.',
  'Up to five links to your portfolio, published work or professional profile.',
  'An identity reference we can check — a profile URL or a professional reference. No documents are uploaded.',
];

const STEPS = [
  {
    title: 'Apply',
    body: 'Tell us your areas of expertise, your background and where we can check your work. One application stays open at a time.',
  },
  {
    title: 'Review',
    body: 'A moderator or administrator reads it and decides. We aim to answer within five days, and we write to you either way.',
  },
  {
    title: 'Publish',
    body: 'Approved instructors get a public profile and can author courses. Every course passes moderation before learners see it.',
  },
];

export default function TeachPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-14">
      <p className="text-xs uppercase tracking-wide text-ink-muted">Teach on SkillNation</p>
      <h1 className="mt-2 text-4xl font-semibold tracking-tight">
        Turn what you know into a course learners finish.
      </h1>
      <p className="mt-4 max-w-2xl text-lg text-ink-secondary">
        SkillNation is a digital learning platform for practical, career-focused skills. Instructors
        author their own courses, keep control of how they teach, and earn from every sale.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link className="btn-primary" href="/instructor/apply">
          Apply to teach
        </Link>
        <Link className="btn-ghost" href="/courses">
          See what learners study
        </Link>
      </div>

      <section aria-labelledby="commission" className="mt-14 rounded-card border border-surface-line bg-surface-raised p-6">
        <h2 id="commission" className="text-2xl font-semibold tracking-tight">
          How you earn
        </h2>
        <p className="mt-3 text-sm text-ink-secondary">
          Instructor courses yield a configured commission split. The platform default is a{' '}
          <strong className="text-ink-primary">25% commission</strong>, so you keep 75% of the net
          course price on each sale. Commission is calculated on the net price at the moment of a
          successful payment and stored with that sale, so the rate in effect when a learner buys is
          the rate that applies to it — a later rate change never rewrites an earlier sale.
        </p>
        <p className="mt-3 text-sm text-ink-secondary">
          Your earnings and balance appear in your instructor area, and you can request a withdrawal
          to a saved bank account once your available balance reaches the platform minimum. The
          finance team reviews each request before it is paid, so no payout date is promised here.
        </p>
      </section>

      <section aria-labelledby="requirements" className="mt-12">
        <h2 id="requirements" className="text-2xl font-semibold tracking-tight">
          What you need to apply
        </h2>
        <ul className="mt-4 space-y-2 text-sm text-ink-secondary">
          {REQUIREMENTS.map((item) => (
            <li key={item} className="flex gap-3">
              <span aria-hidden="true" className="text-ember-from">
                ▸
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="steps" className="mt-12">
        <h2 id="steps" className="text-2xl font-semibold tracking-tight">
          How it works
        </h2>
        <ol className="mt-4 grid gap-4 sm:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="rounded-card border border-surface-line bg-surface-raised p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Step {index + 1}
              </p>
              <h3 className="mt-1 text-base font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm text-ink-secondary">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="apply-now" className="mt-14 rounded-card border border-surface-line p-6">
        <h2 id="apply-now" className="text-xl font-semibold tracking-tight">
          Ready to apply?
        </h2>
        <p className="mt-2 text-sm text-ink-secondary">
          You will need a verified account. If your email is not verified yet, verify it first — the
          application form refuses unverified accounts.
        </p>
        <Link className="btn-primary mt-4" href="/instructor/apply">
          Start your application
        </Link>
      </section>
    </main>
  );
}
