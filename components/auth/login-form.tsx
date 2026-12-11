'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { FieldError, fieldA11y, focusFirstInvalid } from '../forms/field-error';

type ErrorBody = { error?: { message?: string; fields?: Record<string, string>; code?: string } };

export function LoginForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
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
      // Pages that need a session send the visitor here with `?next=`; only a local path is
      // followed, so a crafted link cannot bounce the browser to another site.
      const next = new URLSearchParams(window.location.search).get('next');
      router.push(next && next.startsWith('/') && !next.startsWith('//') ? next : '/');
      router.refresh();
      return;
    }

    const body = (await response.json().catch(() => ({}))) as ErrorBody;
    setMessage(body.error?.message ?? 'Unable to sign in.');
    setFields(body.error?.fields ?? {});
    setPending(false);
    focusFirstInvalid(formElement, body.error?.fields ?? {});
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div>
        <label className="block text-sm text-ink-secondary" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required
          className="mt-1 w-full rounded-xl border border-line-strong bg-surface-raised px-4 py-2.5 text-sm"
          {...fieldA11y('email', fields.email)} />
        <FieldError field="email" message={fields.email} />
      </div>
      <div>
        <label className="block text-sm text-ink-secondary" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required
          className="mt-1 w-full rounded-xl border border-line-strong bg-surface-raised px-4 py-2.5 text-sm"
          {...fieldA11y('password', fields.password)} />
        <FieldError field="password" message={fields.password} />
      </div>
      {message && (
        <p role="alert" className="text-sm text-red-400">
          {message}
        </p>
      )}
      <button type="submit" className="btn-primary w-full" disabled={pending}>
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
