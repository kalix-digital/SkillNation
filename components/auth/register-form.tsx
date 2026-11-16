'use client';

import { useState } from 'react';
import { FieldError } from './form-shell';

type ErrorBody = { error?: { message?: string; fields?: Record<string, string> } };

export function RegisterForm() {
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    setFields({});

    const form = new FormData(event.currentTarget);
    const response = await fetch('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: form.get('displayName'),
        email: form.get('email'),
        password: form.get('password'),
      }),
    });

    if (response.ok) {
      setDone(true);
      setPending(false);
      return;
    }

    const body = (await response.json().catch(() => ({}))) as ErrorBody;
    setMessage(body.error?.message ?? 'Unable to create your account.');
    setFields(body.error?.fields ?? {});
    setPending(false);
  }

  if (done) {
    return (
      <div className="rounded-card border border-surface-line bg-surface-raised p-6 text-sm text-ink-secondary">
        Check your inbox. We sent a verification link to the address you entered — follow it to finish
        setting up your account.
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div>
        <label className="block text-sm text-ink-secondary" htmlFor="displayName">Full name</label>
        <input id="displayName" name="displayName" autoComplete="name" required minLength={2} maxLength={80}
          className="mt-1 w-full rounded-xl border border-surface-line bg-surface-raised px-4 py-2.5 text-sm" />
        <FieldError message={fields.displayName} />
      </div>
      <div>
        <label className="block text-sm text-ink-secondary" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required
          className="mt-1 w-full rounded-xl border border-surface-line bg-surface-raised px-4 py-2.5 text-sm" />
        <FieldError message={fields.email} />
      </div>
      <div>
        <label className="block text-sm text-ink-secondary" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={8}
          className="mt-1 w-full rounded-xl border border-surface-line bg-surface-raised px-4 py-2.5 text-sm" />
        <p className="mt-1 text-xs text-ink-muted">At least 8 characters, including a letter and a number.</p>
        <FieldError message={fields.password} />
      </div>
      {message && <p className="text-sm text-red-400">{message}</p>}
      <button type="submit" className="btn-primary w-full" disabled={pending}>
        {pending ? 'Creating account…' : 'Create account'}
      </button>
    </form>
  );
}
