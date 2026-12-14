'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AuthField, AuthSubmit } from './auth-field';
import { AuthIcon } from './auth-icons';

/**
 * The reset-link request (Product Owner mock, 14 December 2026).
 *
 * The answer is always the same, whether or not an account exists (SN-API-005), so the panel never
 * says that an address is registered. The reader gets the way back to sign-in either way.
 */
export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const sentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (sent) sentRef.current?.focus();
  }, [sent]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    const form = new FormData(event.currentTarget);
    await fetch('/api/v1/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: form.get('email') }),
    });
    setSent(true);
    setPending(false);
  }

  if (sent) {
    return (
      <div ref={sentRef} role="status" tabIndex={-1} className="text-center focus:outline-none">
        <span
          aria-hidden="true"
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-accent/15 text-violet-accent"
        >
          <AuthIcon name="mail" className="h-8 w-8" />
        </span>
        <h2 className="mt-4 text-xl font-extrabold tracking-tight text-ink-primary">Check your inbox</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          If that address has an account, a reset link is on its way. The link opens a page where you set
          a new password.
        </p>
        <Link
          href="/login"
          className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-[linear-gradient(95deg,#FF7A18_0%,#C026D3_55%,#7C3AED_100%)] px-6 py-3.5 text-sm font-bold text-white"
        >
          <AuthIcon name="arrowLeft" className="h-4 w-4" />
          Back to Login
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <AuthField
        label="Email address"
        name="email"
        type="email"
        icon="mail"
        placeholder="Enter your email address"
        autoComplete="email"
      />

      <AuthSubmit pending={pending}>
        {pending ? 'Sending…' : 'Send Reset Link'}
        {!pending && <AuthIcon name="arrowRight" className="h-4 w-4" />}
      </AuthSubmit>

      <div className="flex items-center gap-3 pt-1 text-xs text-ink-muted">
        <span aria-hidden="true" className="h-px flex-1 bg-white/10" />
        OR
        <span aria-hidden="true" className="h-px flex-1 bg-white/10" />
      </div>

      <Link
        href="/login"
        className="flex w-full items-center justify-center gap-2 rounded-full border border-violet-accent/50 px-6 py-3 text-sm font-semibold text-ink-primary transition-colors hover:border-violet-accent hover:bg-violet-accent/10"
      >
        <AuthIcon name="arrowLeft" className="h-4 w-4" />
        Back to Login
      </Link>
    </form>
  );
}
