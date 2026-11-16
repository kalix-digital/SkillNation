'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { FieldError } from './form-shell';

type ErrorBody = { error?: { message?: string; fields?: Record<string, string>; code?: string } };

export function LoginForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    setFields({});

    const form = new FormData(event.currentTarget);
    const response = await fetch('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: form.get('email'), password: form.get('password') }),
    });

    if (response.ok) {
      router.push('/');
      router.refresh();
      return;
    }

    const body = (await response.json().catch(() => ({}))) as ErrorBody;
    setMessage(body.error?.message ?? 'Unable to sign in.');
    setFields(body.error?.fields ?? {});
    setPending(false);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div>
        <label className="block text-sm text-ink-secondary" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required
          className="mt-1 w-full rounded-xl border border-surface-line bg-surface-raised px-4 py-2.5 text-sm" />
        <FieldError message={fields.email} />
      </div>
      <div>
        <label className="block text-sm text-ink-secondary" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required
          className="mt-1 w-full rounded-xl border border-surface-line bg-surface-raised px-4 py-2.5 text-sm" />
        <FieldError message={fields.password} />
      </div>
      {message && <p className="text-sm text-red-400">{message}</p>}
      <button type="submit" className="btn-primary w-full" disabled={pending}>
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
