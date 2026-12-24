'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { deviceFingerprint } from '@/lib/device';
import { AuthField, AuthSubmit } from './auth-field';
import { AuthIcon } from './auth-icons';

/**
 * The screen the reset link opens (Product Owner mock, 14 December 2026).
 *
 * The mock shows one card for the request and one for the new password; this is the second: the
 * token comes from the email link and the reader chooses a new password (SN-API-006). A missing
 * token is not a form to fill in, so the page says what is wrong and offers a fresh link.
 */
export function ResetPasswordForm() {
  const params = useSearchParams();
  const tokenHash = params.get('token_hash') ?? '';
  const [state, setState] = useState<'idle' | 'pending' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') ?? '');
    const confirm = String(form.get('confirmPassword') ?? '');

    if (password !== confirm) {
      setFields({ confirmPassword: 'The two passwords do not match.' });
      setState('idle');
      return;
    }

    setState('pending');
    setFields({});
    const response = await fetch('/api/v1/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-sn-device': deviceFingerprint() },
      body: JSON.stringify({ tokenHash, password }),
    });
    if (response.ok) {
      setState('done');
      return;
    }
    const body = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
    setMessage(body.error?.message ?? 'This link is no longer valid.');
    setState('error');
  }

  if (!tokenHash && state !== 'done') {
    return (
      <div className="space-y-4 text-center">
        <p role="alert" className="text-sm text-ink-secondary">
          This reset link is missing its token. Request a new one.
        </p>
        <Link
          href="/forgot-password"
          className="flex w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(95deg,#FF7A18_0%,#C026D3_55%,#7C3AED_100%)] px-6 py-3.5 text-sm font-bold text-white"
        >
          Request a New Link
          <AuthIcon name="arrowRight" className="h-4 w-4" />
        </Link>
        <Link href="/login" className="inline-flex items-center gap-2 text-sm font-semibold text-violet-accent hover:underline">
          Back to Login
        </Link>
      </div>
    );
  }

  if (state === 'done') {
    return (
      <div role="status" className="text-center">
        <span
          aria-hidden="true"
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[linear-gradient(135deg,#34D399_0%,#0E9F5B_100%)] text-white"
        >
          <AuthIcon name="check" className="h-8 w-8" />
        </span>
        <h2 className="mt-4 text-xl font-extrabold tracking-tight text-ink-primary">Password updated</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          Your password has changed and you are signed in.
        </p>
        <Link
          href="/courses"
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(95deg,#FF7A18_0%,#C026D3_55%,#7C3AED_100%)] px-6 py-3.5 text-sm font-bold text-white"
        >
          Browse Courses
          <AuthIcon name="arrowRight" className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <AuthField
        label="New password"
        name="password"
        type="password"
        icon="lock"
        placeholder="New password"
        autoComplete="new-password"
        minLength={8}
        hint="At least 8 characters, including a letter and a number."
        error={fields.password}
      />
      <AuthField
        label="Confirm new password"
        name="confirmPassword"
        type="password"
        icon="lock"
        placeholder="Confirm new password"
        autoComplete="new-password"
        minLength={8}
        error={fields.confirmPassword}
      />

      {state === 'error' && (
        <p role="alert" className="text-sm text-red-400">
          {message}{' '}
          <Link href="/forgot-password" className="font-semibold text-violet-accent hover:underline">
            Request a new link
          </Link>
        </p>
      )}

      <AuthSubmit pending={state === 'pending'}>
        {state === 'pending' ? 'Saving…' : 'Save New Password'}
        {state !== 'pending' && <AuthIcon name="arrowRight" className="h-4 w-4" />}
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
