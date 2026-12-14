import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { AuthPillLink, AuthShell } from '@/components/auth/auth-shell';
import { AuthIcon } from '@/components/auth/auth-icons';

export const metadata: Metadata = {
  title: 'Account suspended',
  robots: { index: false, follow: false },
};

/**
 * `/account-suspended`, drawn to the Product Owner's mock of 14 December 2026.
 *
 * A suspended account is refused at sign-in (SN-FR-017): `POST /api/v1/auth/login` answers `403
 * account_inactive`, and the sign-in form sends the reader here. The page says what to do and
 * offers the support inbox the deployment sets. The status itself is not read here — nobody is
 * signed in on this page — so it names no reason and no date.
 */
export default function AccountSuspendedPage() {
  const mailbox = process.env.SUPPORT_EMAIL?.trim();

  return (
    <AuthShell
      topRight={
        <AuthPillLink href="/login" label="">
          <AuthIcon name="arrowLeft" className="h-4 w-4" />
          Back to Login
        </AuthPillLink>
      }
      title={
        <>
          Account <span className="text-red-400">Suspended</span>
        </>
      }
      subtitle="Your SkillNation account cannot sign in right now. This is usually a breach of the terms of service or unusual activity."
      hero={
        <div className="relative">
          <div className="relative mx-auto flex h-[18rem] w-full max-w-[22rem] items-end justify-center sm:h-[22rem] lg:mx-0 lg:h-[26rem]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 h-60 w-60 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[conic-gradient(from_200deg,rgba(239,68,68,0.85),rgba(124,58,237,0.9),rgba(255,122,24,0.8),rgba(239,68,68,0.85))] opacity-70 blur-[2px] sm:h-72 sm:w-72"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_50%_40%,rgba(20,16,32,0.55),rgba(10,10,15,0.85))] sm:h-56 sm:w-56"
            />
            <Image
              src="/images/auth-suspended.png"
              alt="A learner looking at a laptop with concern"
              width={803}
              height={735}
              priority
              sizes="(min-width: 1024px) 380px, 90vw"
              className="relative h-full w-auto object-contain object-bottom"
            />
          </div>

          <h2 className="mt-4 text-[2.5rem] font-extrabold leading-[1.03] tracking-[-0.03em] sm:text-6xl lg:text-[3.4rem]">
            Locked Out
            <br />
            <span className="bg-[linear-gradient(95deg,#F87171_0%,#FB7185_45%,#C026D3_100%)] bg-clip-text text-transparent">
              For Now
            </span>
          </h2>
          <p className="mt-4 max-w-md text-base leading-relaxed text-ink-secondary">
            Your learning records are kept. The support team can explain the decision and tell you
            whether the account can be restored.
          </p>
        </div>
      }
      cardFooter={
        <p className="flex flex-wrap items-center justify-center gap-1.5">
          <AuthIcon name="users" className="h-4 w-4 text-violet-accent" />
          Need help? Our support team is here for you.
          {mailbox ? (
            <a href={`mailto:${mailbox}`} className="font-semibold text-violet-accent hover:underline">
              {mailbox}
            </a>
          ) : (
            <Link href="/contact" className="font-semibold text-violet-accent hover:underline">
              Contact support
            </Link>
          )}
        </p>
      }
    >
      <div className="rounded-2xl border border-white/10 bg-surface-overlay/40 p-5">
        <p className="flex items-center gap-2 text-sm font-bold text-ink-primary">
          <span
            aria-hidden="true"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-violet-accent text-xs font-black text-white"
          >
            i
          </span>
          What you can do
        </p>
        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ink-secondary">
          <li className="flex gap-2">
            <span aria-hidden="true" className="text-violet-accent">
              •
            </span>
            If you believe this is a mistake, contact the support team.
          </li>
          <li className="flex gap-2">
            <span aria-hidden="true" className="text-violet-accent">
              •
            </span>
            <span>
              For more information, read the{' '}
              <Link href="/terms" className="font-semibold text-violet-accent hover:underline">
                Terms of Service
              </Link>
              .
            </span>
          </li>
        </ul>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/contact"
          className="flex items-center justify-center gap-2 rounded-full bg-[linear-gradient(95deg,#FF7A18_0%,#C026D3_55%,#7C3AED_100%)] px-5 py-3.5 text-sm font-bold text-white"
        >
          <AuthIcon name="mail" className="h-4 w-4" />
          Contact Support
        </Link>
        <Link
          href="/"
          className="flex items-center justify-center gap-2 rounded-full border border-violet-accent/50 px-5 py-3.5 text-sm font-semibold text-ink-primary transition-colors hover:border-violet-accent hover:bg-violet-accent/10"
        >
          <AuthIcon name="user" className="h-4 w-4" />
          Go to Homepage
        </Link>
      </div>
    </AuthShell>
  );
}
