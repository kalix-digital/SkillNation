'use client';

import { useEffect, useRef, useState } from 'react';
import { deviceFingerprint } from '@/lib/device';
import { focusFirstInvalid } from '../forms/field-error';
import { AuthField, AuthSubmit } from './auth-field';
import { VerifyEmailPanel } from './verify-email-panel';

type ErrorBody = { error?: { message?: string; fields?: Record<string, string> } };

/**
 * The sign-up form (Product Owner mock, 14 December 2026).
 *
 * The fields are the ones the API takes: display name, email and password (SN-API-001). The mock
 * also shows Google, Apple and a phone number; the platform has no social sign-in and does not
 * collect a phone number, so neither is drawn. The confirm field is a client check only — the API
 * knows one password — and it stops a typo before the account is made.
 *
 * On success the card shows the mock's "check your email" panel, because registration sends a
 * verification link.
 */
export function RegisterForm() {
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const doneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (done) doneRef.current?.focus();
  }, [done]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setPending(true);
    setMessage(null);
    setFields({});

    const form = new FormData(formElement);
    const password = String(form.get('password') ?? '');
    const confirm = String(form.get('confirmPassword') ?? '');

    if (password !== confirm) {
      const mismatch = { confirmPassword: 'The two passwords do not match.' };
      setFields(mismatch);
      setMessage('Please correct the highlighted field.');
      setPending(false);
      focusFirstInvalid(formElement, mismatch);
      return;
    }

    // F02: the code and course come from the link or the cookie the course page set. The server
    // validates the code again; nothing here is trusted.
    const params = new URLSearchParams(window.location.search);
    const cookie = (name: string): string | null => {
      const hit = document.cookie.split('; ').find((entry) => entry.startsWith(`${name}=`));
      return hit ? decodeURIComponent(hit.slice(name.length + 1)) : null;
    };
    const ref = params.get('ref') ?? cookie('sn_ref');
    const courseId = params.get('course') ?? cookie('sn_ref_course');
    const email = String(form.get('email') ?? '');

    const response = await fetch('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-sn-device': deviceFingerprint() },
      body: JSON.stringify({
        displayName: form.get('displayName'),
        email,
        password,
        ref,
        courseId,
      }),
    });

    if (response.ok) {
      setPending(false);
      setDone(email);
      return;
    }

    const body = (await response.json().catch(() => ({}))) as ErrorBody;
    setMessage(body.error?.message ?? 'Unable to create your account.');
    setFields(body.error?.fields ?? {});
    setPending(false);
    focusFirstInvalid(formElement, body.error?.fields ?? {});
  }

  if (done) {
    return (
      <div ref={doneRef} role="status" tabIndex={-1} className="focus:outline-none">
        <VerifyEmailPanel email={done} />
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <AuthField
        label="Full name"
        name="displayName"
        icon="user"
        placeholder="Full Name"
        autoComplete="name"
        minLength={2}
        maxLength={80}
        error={fields.displayName}
      />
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
        label="Create password"
        name="password"
        type="password"
        icon="lock"
        placeholder="Create Password"
        autoComplete="new-password"
        minLength={8}
        hint="At least 8 characters, including a letter and a number."
        error={fields.password}
      />
      <AuthField
        label="Confirm password"
        name="confirmPassword"
        type="password"
        icon="lock"
        placeholder="Confirm Password"
        autoComplete="new-password"
        minLength={8}
        error={fields.confirmPassword}
      />

      {message && (
        <p role="alert" className="text-sm text-red-400">
          {message}
        </p>
      )}
      <AuthSubmit pending={pending}>
        {pending ? 'Creating account…' : 'Create Account'}
        {!pending && (
          <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
          </svg>
        )}
      </AuthSubmit>
    </form>
  );
}
