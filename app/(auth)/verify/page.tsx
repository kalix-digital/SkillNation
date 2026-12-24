'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AuthPillLink, AuthShell } from '@/components/auth/auth-shell';
import { AuthIcon, type AuthIconName } from '@/components/auth/auth-icons';
import { deviceFingerprint } from '@/lib/device';

/**
 * `/verify` — the link in the verification email lands here, drawn to the Product Owner's
 * "Account Verified!" mock of 14 December 2026.
 *
 * The screen has three states: checking the token, verified, and refused (a used, expired or
 * missing token). Only the verified state congratulates the reader. The mock's "Get Certificates"
 * tile is not drawn, because no course issues a certificate today; progress tracking takes its place.
 */
const VERIFIED_FEATURES: { icon: AuthIconName; tone: string; title: string }[] = [
  { icon: 'play', tone: 'bg-tile-violet', title: 'Access Courses' },
  { icon: 'award', tone: 'bg-tile-blue', title: 'Track Progress' },
  { icon: 'users', tone: 'bg-tile-orange', title: 'Join Community' },
  { icon: 'rocket', tone: 'bg-tile-green', title: 'Become an Instructor' },
];

function VerifyRunner() {
  const params = useSearchParams();
  const router = useRouter();
  const tokenHash = params.get('token_hash') ?? '';
  const [state, setState] = useState<'pending' | 'done' | 'error'>('pending');
  const [message, setMessage] = useState('');
  const [redirectTo, setRedirectTo] = useState('/onboarding');

  useEffect(() => {
    if (!tokenHash) {
      setState('error');
      setMessage('This verification link is missing its token. Request a new email.');
      return;
    }
    let cancelled = false;
    (async () => {
      const response = await fetch('/api/v1/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-sn-device': deviceFingerprint() },
        body: JSON.stringify({ tokenHash }),
      });
      if (cancelled) return;
      if (response.ok) {
        const body = (await response.json().catch(() => ({}))) as { data?: { redirectTo?: string } };
        setRedirectTo(body.data?.redirectTo || '/onboarding');
        setState('done');
        return;
      }
      const body = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
      setMessage(body.error?.message ?? 'This link has expired.');
      setState('error');
    })();
    return () => {
      cancelled = true;
    };
  }, [tokenHash]);

  return (
    <AuthShell
      topRight={
        <AuthPillLink href="/login" label="">
          <AuthIcon name="arrowLeft" className="h-4 w-4" />
          Back to Login
        </AuthPillLink>
      }
      title={state === 'done' ? 'Account Verified!' : 'Email Verification'}
      subtitle={
        state === 'done'
          ? 'Your SkillNation account has been verified. You can start learning now.'
          : state === 'pending'
            ? 'We are checking your verification link.'
            : 'This link could not be used.'
      }
      hero={
        <div className="relative">
          <div className="relative">
            <div className="relative mx-auto flex h-[16rem] w-full max-w-[20rem] items-end justify-center sm:h-[20rem] lg:mx-0 lg:h-[23rem]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[conic-gradient(from_200deg,rgba(52,211,153,0.9),rgba(124,58,237,0.9),rgba(255,122,24,0.85),rgba(52,211,153,0.9))] opacity-80 blur-[2px] sm:h-64 sm:w-64"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_50%_40%,rgba(20,16,32,0.5),rgba(10,10,15,0.85))] sm:h-52 sm:w-52"
              />
              <Image
                src="/images/auth-login.png"
                alt="A smiling learner holding a laptop"
                width={694}
                height={1000}
                priority
                sizes="(min-width: 1024px) 380px, 90vw"
                className="relative h-full w-auto object-contain object-bottom"
              />

              {state !== 'done' && (
                <p
                  aria-hidden="true"
                  className="absolute -right-6 top-0 -rotate-6 font-script text-[1.5rem] font-bold leading-[0.95] text-ink-primary drop-shadow-[0_2px_10px_rgba(10,10,15,0.85)] sm:text-[1.8rem] lg:-right-10"
                >
                  Check Your
                  <br />
                  <span className="bg-headline-accent bg-clip-text text-transparent">Email!</span>
                </p>
              )}
            </div>
          </div>

          <h2 className="mt-4 text-[2.6rem] font-extrabold leading-[1.03] tracking-[-0.03em] sm:text-6xl lg:text-[3.5rem]">
            One Link,
            <br />
            <span className="bg-headline-accent bg-clip-text text-transparent">Full Access</span>
          </h2>
          <p className="mt-4 max-w-md text-base leading-relaxed text-ink-secondary">
            Verifying your email keeps your account and your course progress safe. It takes a moment.
          </p>
        </div>
      }
    >
      {state === 'pending' && (
        <p className="text-center text-sm text-ink-secondary" role="status">
          Verifying your email…
        </p>
      )}

      {state === 'done' && (
        <div className="text-center">
          <span
            aria-hidden="true"
            className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[linear-gradient(135deg,#34D399_0%,#0E9F5B_100%)] text-white shadow-lg shadow-emerald-500/30"
          >
            <AuthIcon name="check" className="h-10 w-10" />
          </span>
          <p className="mt-4 text-sm leading-relaxed text-ink-secondary">
            Congratulations! Your account is verified and you are signed in.
          </p>

          <ul className="mt-5 grid grid-cols-2 gap-2.5">
            {VERIFIED_FEATURES.map((feature) => (
              <li
                key={feature.title}
                className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-surface-overlay/40 px-3 py-3 text-left"
              >
                <span
                  aria-hidden="true"
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white ${feature.tone}`}
                >
                  <AuthIcon name={feature.icon} className="h-4 w-4" />
                </span>
                <span className="text-xs font-semibold text-ink-primary">{feature.title}</span>
              </li>
            ))}
          </ul>

          <Link
            href={redirectTo}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(95deg,#FF7A18_0%,#C026D3_55%,#7C3AED_100%)] px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-violet-accent/25"
          >
            Start Learning Now
            <AuthIcon name="arrowRight" className="h-4 w-4" />
          </Link>
          <Link href="/dashboard" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-violet-accent hover:underline">
            <AuthIcon name="user" className="h-4 w-4" />
            Go to Dashboard
          </Link>
        </div>
      )}

      {state === 'error' && (
        <div className="space-y-4 text-center">
          <p role="alert" className="text-sm text-red-400">
            {message}
          </p>
          <p className="text-sm leading-relaxed text-ink-secondary">
            Sign in and ask for a new link from the verification notice on your dashboard.
          </p>
          <Link
            href="/login"
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(95deg,#FF7A18_0%,#C026D3_55%,#7C3AED_100%)] px-6 py-3.5 text-sm font-bold text-white"
          >
            Back to Sign In
            <AuthIcon name="arrowRight" className="h-4 w-4" />
          </Link>
          <Link href="/contact" className="inline-flex items-center gap-2 text-sm font-semibold text-violet-accent hover:underline">
            Contact support
          </Link>
        </div>
      )}
    </AuthShell>
  );
}

export default function VerifyPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-md px-6 py-16 text-sm text-ink-muted" role="status">
          Loading…
        </main>
      }
    >
      <VerifyRunner />
    </Suspense>
  );
}
