'use client';

import Link from 'next/link';
import { useState } from 'react';

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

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

  return (
    <div className="mx-auto w-full max-w-md px-6 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">Reset your password</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        Enter your email and we will send a reset link. The response is the same whether or not an
        account exists.
      </p>

      {sent ? (
        <div className="mt-6 rounded-card border border-surface-line bg-surface-raised p-6 text-sm text-ink-secondary">
          If that address has an account, a reset link is on its way. Check your inbox.
        </div>
      ) : (
        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <input name="email" type="email" required placeholder="you@example.com" aria-label="Email"
            className="w-full rounded-xl border border-surface-line bg-surface-raised px-4 py-2.5 text-sm" />
          <button type="submit" className="btn-primary w-full" disabled={pending}>
            {pending ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      )}

      <p className="mt-6 text-sm text-ink-secondary">
        <Link className="text-ember-from" href="/login">Back to sign in</Link>
      </p>
    </div>
  );
}
