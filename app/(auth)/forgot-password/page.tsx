'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { FormShell } from '@/components/auth/form-shell';

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const sentRef = useRef<HTMLDivElement>(null);

  // The form is replaced by the confirmation panel, so focus has to follow it.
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

  return (
    <FormShell
      title="Reset your password"
      subtitle="Enter your email and we will send a reset link. The response is the same whether or not an account exists."
      footer={
        <Link className="text-ember-from" href="/login">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <div
          ref={sentRef}
          role="status"
          tabIndex={-1}
          className="rounded-card border border-surface-line bg-surface-raised p-6 text-sm text-ink-secondary"
        >
          If that address has an account, a reset link is on its way. Check your inbox.
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <input name="email" type="email" required placeholder="you@example.com" aria-label="Email"
            className="w-full rounded-xl border border-line-strong bg-surface-raised px-4 py-2.5 text-sm" />
          <button type="submit" className="btn-primary w-full" disabled={pending}>
            {pending ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      )}
    </FormShell>
  );
}
