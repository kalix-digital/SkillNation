'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { FormShell } from '@/components/auth/form-shell';

function ResetForm() {
  const params = useSearchParams();
  const tokenHash = params.get('token_hash') ?? '';
  const [state, setState] = useState<'idle' | 'pending' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState('pending');
    const form = new FormData(event.currentTarget);
    const response = await fetch('/api/v1/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tokenHash, password: form.get('password') }),
    });
    if (response.ok) {
      setState('done');
      return;
    }
    const body = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
    setMessage(body.error?.message ?? 'This link is no longer valid.');
    setState('error');
  }

  // Opening the page without a token is not a form to fill in; say what is wrong and offer the
  // way to get a fresh link.
  if (!tokenHash && state !== 'done') {
    return (
      <div className="space-y-4">
        <p role="alert" className="text-sm text-ink-secondary">
          This reset link is missing its token. Request a new one.
        </p>
        <Link className="btn-primary" href="/forgot-password">
          Request a new link
        </Link>
      </div>
    );
  }

  if (state === 'done') {
    return (
      <div
        role="status"
        className="rounded-card border border-surface-line bg-surface-raised p-6 text-sm text-ink-secondary"
      >
        Your password has been updated and you are signed in.
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <input name="password" type="password" required minLength={8} placeholder="New password" aria-label="New password"
        className="w-full rounded-xl border border-line-strong bg-surface-raised px-4 py-2.5 text-sm" />
      <p className="text-xs text-ink-muted">At least 8 characters, including a letter and a number.</p>
      {message && (
        <p role="alert" className="text-sm text-red-400">
          {message}
        </p>
      )}
      <button type="submit" className="btn-primary w-full" disabled={state === 'pending'}>
        {state === 'pending' ? 'Saving…' : 'Set new password'}
      </button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <FormShell
      title="Set a new password"
      footer={
        <Link className="text-ember-from" href="/login">
          Back to sign in
        </Link>
      }
    >
      <Suspense fallback={<p className="text-sm text-ink-muted">Loading…</p>}>
        <ResetForm />
      </Suspense>
    </FormShell>
  );
}
