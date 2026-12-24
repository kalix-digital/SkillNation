'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useState } from 'react';
import { deviceFingerprint } from '@/lib/device';
import { focusFirstInvalid } from '../forms/field-error';
import { AuthField, AuthSubmit } from './auth-field';

type ErrorBody = { error?: { message?: string; fields?: Record<string, string>; code?: string } };

/**
 * The sign-in form (Product Owner mock, 14 December 2026).
 *
 * The mock also shows Google, Apple and a "Remember me" checkbox. The platform signs in with an
 * email and a password only, and the session cookie's lifetime is set by the server, so a
 * "Remember me" switch would control nothing; neither is drawn.
 *
 * Pages that need a session send the visitor here with `?next=`; only a local path is followed, so
 * a crafted link cannot bounce the browser to another site.
 */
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
      headers: { 'Content-Type': 'application/json', 'x-sn-device': deviceFingerprint() },
      body: JSON.stringify({ email: form.get('email'), password: form.get('password') }),
    });

    if (response.ok) {
      const body = (await response.json().catch(() => ({}))) as { data?: { redirectTo?: string | null } };
      const next = new URLSearchParams(window.location.search).get('next');
      const target =
        next && next.startsWith('/') && !next.startsWith('//')
          ? next
          : body.data?.redirectTo || '/';
      router.push(target);
      router.refresh();
      return;
    }

    const body = (await response.json().catch(() => ({}))) as ErrorBody;
    // A suspended or deactivated account is refused with `account_inactive` (SN-FR-017), so the
    // reader goes to the page that explains the state instead of reading a line under the form.
    if (body.error?.code === 'account_inactive') {
      router.push('/account-suspended');
      return;
    }
    if (body.error?.code === 'email_unverified') {
      const email = String(form.get('email') ?? '').trim();
      router.push(`/confirm-email?email=${encodeURIComponent(email)}`);
      return;
    }
    setMessage(body.error?.message ?? 'Unable to sign in.');
    setFields(body.error?.fields ?? {});
    setPending(false);
    focusFirstInvalid(formElement, body.error?.fields ?? {});
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <AuthField
        label="Email address"
        name="email"
        type="email"
        icon="mail"
        placeholder="Email Address"
        autoComplete="email"
        error={fields.email}
      />
      <AuthField
        label="Password"
        name="password"
        type="password"
        icon="lock"
        placeholder="Password"
        autoComplete="current-password"
        error={fields.password}
      />

      <div className="flex items-center justify-end">
        <Link href="/forgot-password" className="text-sm font-semibold text-violet-accent hover:underline">
          Forgot Password?
        </Link>
      </div>

      {message && (
        <p role="alert" className="text-sm text-red-400">
          {message}
        </p>
      )}

      <AuthSubmit pending={pending}>
        {pending ? 'Signing in…' : 'Log In'}
        {!pending && (
          <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
          </svg>
        )}
      </AuthSubmit>
    </form>
  );
}
