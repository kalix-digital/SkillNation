'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AuthIcon } from './auth-icons';

const COOLDOWN_SECONDS = 60;

/**
 * "Check your email" (Product Owner mock, 14 December 2026), shown in the card once registration
 * succeeds. The resend button uses the same endpoint as `ResendVerification` (SN-API-003) and keeps
 * the mock's one-minute countdown, so the reader can see when a new link is due.
 *
 * The response is neutral: it never says whether an address exists, and a success message does not
 * promise that a message arrived.
 */
export function VerifyEmailPanel({ email }: { email: string }) {
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function resend() {
    if (status === 'sending' || cooldown > 0) return;
    setStatus('sending');
    try {
      const response = await fetch('/api/v1/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (!response.ok) {
        setStatus('error');
        return;
      }
      setStatus('sent');
      setCooldown(COOLDOWN_SECONDS);
    } catch {
      setStatus('error');
    }
  }

  return (
    <div className="text-center">
      <span
        aria-hidden="true"
        className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-accent/15 text-violet-accent"
      >
        <AuthIcon name="mail" className="h-8 w-8" />
      </span>
      <h2 className="mt-4 text-xl font-extrabold tracking-tight text-ink-primary">Email Verification</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
        We&apos;ve sent a verification link to your email address. Check your inbox and click the link
        to verify your account.
      </p>

      <div className="mt-5 flex items-start gap-3 rounded-2xl border border-white/10 bg-surface-overlay/40 p-4 text-left">
        <span aria-hidden="true" className="mt-0.5 shrink-0 text-ink-muted">
          <AuthIcon name="mail" className="h-5 w-5" />
        </span>
        <div>
          <p className="text-sm font-semibold text-ink-primary">Didn&apos;t receive the email?</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
            Check your spam folder, or request a new link.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={resend}
        disabled={status === 'sending' || cooldown > 0}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(95deg,#FF7A18_0%,#C026D3_55%,#7C3AED_100%)] px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-violet-accent/25 transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
      >
        <AuthIcon name="arrowRight" className="h-4 w-4 -scale-x-100" />
        {status === 'sending' ? 'Sending…' : cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend Verification Email'}
      </button>

      {status === 'sent' && (
        <p role="status" className="mt-3 text-xs text-ink-muted">
          Request received. A new link is on its way if the address still needs verification.
        </p>
      )}
      {status === 'error' && (
        <p role="alert" className="mt-3 text-xs text-red-400">
          Could not send a new link right now. Try again shortly.
        </p>
      )}

      <p className="mt-4 text-xs text-ink-muted">
        You can request a new link in <span className="font-semibold text-ink-primary">1 minute</span>.
      </p>

      <div className="mt-5 flex items-center gap-3 text-xs text-ink-muted">
        <span aria-hidden="true" className="h-px flex-1 bg-white/10" />
        or
        <span aria-hidden="true" className="h-px flex-1 bg-white/10" />
      </div>

      <Link href="/login" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-violet-accent hover:underline">
        <AuthIcon name="arrowLeft" className="h-4 w-4" />
        Go Back to Login
      </Link>
    </div>
  );
}
