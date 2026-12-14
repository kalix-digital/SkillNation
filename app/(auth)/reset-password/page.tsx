import Image from 'next/image';
import Link from 'next/link';
import { Suspense } from 'react';
import { AuthPillLink, AuthShell } from '@/components/auth/auth-shell';
import { AuthIcon } from '@/components/auth/auth-icons';
import { ResetPasswordForm } from '@/components/auth/reset-password-form';

/**
 * `/reset-password`, drawn to the Product Owner's mocks of 14 December 2026.
 *
 * This is the page the emailed reset link opens (SN-API-006): the token comes from the link and the
 * card asks for the new password twice. A missing token is refused in the card with the way to a
 * fresh link. The figure is a cut-out PNG and is hidden on a phone, where the form comes first.
 */
export default function ResetPasswordPage() {
  return (
    <AuthShell
      topRight={
        <AuthPillLink href="/login" label="">
          <AuthIcon name="arrowLeft" className="h-4 w-4" />
          Back to Login
        </AuthPillLink>
      }
      title="Reset Password"
      subtitle="Choose a new password for your account. Use at least eight characters with a letter and a number."
      hero={
        <div className="relative">
          <div className="relative mx-auto flex h-[18rem] w-full max-w-[22rem] items-end justify-center sm:h-[22rem] lg:mx-0 lg:h-[26rem]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 h-60 w-60 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[conic-gradient(from_200deg,rgba(124,58,237,0.95),rgba(255,122,24,0.9),rgba(176,30,143,0.85),rgba(124,58,237,0.95))] opacity-80 blur-[2px] sm:h-72 sm:w-72"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_50%_40%,rgba(20,16,32,0.5),rgba(10,10,15,0.85))] sm:h-56 sm:w-56"
            />
            <Image
              src="/images/auth-forgot.png"
              alt="A learner checking a password reset link on a phone"
              width={778}
              height={1000}
              priority
              sizes="(min-width: 1024px) 380px, 90vw"
              className="relative h-full w-auto object-contain object-bottom"
            />
          </div>

          <h2 className="mt-4 text-[2.5rem] font-extrabold leading-[1.03] tracking-[-0.03em] sm:text-6xl lg:text-[3.4rem]">
            Reset Your
            <br />
            <span className="bg-headline-accent bg-clip-text text-transparent">Password</span>
          </h2>
          <p className="mt-4 max-w-md text-base leading-relaxed text-ink-secondary">
            The link came from your email, and it works once. Set the password you want to use from now on.
          </p>

          <div className="mt-6 flex items-start gap-4 rounded-2xl border border-white/10 bg-surface-raised/70 p-5">
            <span
              aria-hidden="true"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-violet-accent/20 text-violet-accent"
            >
              <AuthIcon name="lock" className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-ink-primary">Keep it private</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
                SkillNation never asks for your password in an email or a message.
              </p>
            </div>
          </div>
        </div>
      }
      cardFooter={
        <p className="flex flex-wrap items-center justify-center gap-1.5 text-sm text-ink-secondary">
          Need help?
          <Link href="/contact" className="font-semibold text-violet-accent hover:underline">
            Contact Support
          </Link>
        </p>
      }
    >
      <Suspense fallback={<p className="text-center text-sm text-ink-muted">Loading…</p>}>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
