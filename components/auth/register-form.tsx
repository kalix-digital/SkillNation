'use client';

import { useEffect, useRef, useState } from 'react';
import { FieldError, fieldA11y, focusFirstInvalid } from '../forms/field-error';

type ErrorBody = { error?: { message?: string; fields?: Record<string, string> } };

export function RegisterForm() {
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const doneRef = useRef<HTMLDivElement>(null);

  // The form is replaced by the confirmation panel, so focus has to follow it.
  useEffect(() => {
    if (done) doneRef.current?.focus();
  }, [done]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setPending(true);
    setMessage(null);
    setFields({});

    const form = new FormData(event.currentTarget);
    // F02: the code and course come from the link or the cookie the course page set. The server
    // validates the code again; nothing here is trusted.
    const params = new URLSearchParams(window.location.search);
    const cookie = (name: string): string | null => {
      const hit = document.cookie.split('; ').find((entry) => entry.startsWith(`${name}=`));
      return hit ? decodeURIComponent(hit.slice(name.length + 1)) : null;
    };
    const ref = params.get('ref') ?? cookie('sn_ref');
    const courseId = params.get('course') ?? cookie('sn_ref_course');

    const response = await fetch('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: form.get('displayName'),
        email: form.get('email'),
        password: form.get('password'),
        ref,
        courseId,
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
    focusFirstInvalid(formElement, body.error?.fields ?? {});
  }

  if (done) {
    return (
      <div
        ref={doneRef}
        role="status"
        tabIndex={-1}
        className="rounded-card border border-surface-line bg-surface-raised p-6 text-sm text-ink-secondary"
      >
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
          className="mt-1 w-full rounded-xl border border-line-strong bg-surface-raised px-4 py-2.5 text-sm"
          {...fieldA11y('displayName', fields.displayName)} />
        <FieldError field="displayName" message={fields.displayName} />
      </div>
      <div>
        <label className="block text-sm text-ink-secondary" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required
          className="mt-1 w-full rounded-xl border border-line-strong bg-surface-raised px-4 py-2.5 text-sm"
          {...fieldA11y('email', fields.email)} />
        <FieldError field="email" message={fields.email} />
      </div>
      <div>
        <label className="block text-sm text-ink-secondary" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={8}
          className="mt-1 w-full rounded-xl border border-line-strong bg-surface-raised px-4 py-2.5 text-sm"
          aria-invalid={fields.password ? true : undefined}
          aria-describedby={fields.password ? 'password-hint password-error' : 'password-hint'} />
        <p id="password-hint" className="mt-1 text-xs text-ink-muted">
          At least 8 characters, including a letter and a number.
        </p>
        <FieldError field="password" message={fields.password} />
      </div>
      {message && (
        <p role="alert" className="text-sm text-red-400">
          {message}
        </p>
      )}
      <button type="submit" className="btn-primary w-full" disabled={pending}>
        {pending ? 'Creating account…' : 'Create account'}
      </button>
    </form>
  );
}
