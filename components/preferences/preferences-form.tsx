'use client';

import { useState } from 'react';
import Link from 'next/link';
import { FieldError, fieldA11y, focusFirstInvalid } from '../forms/field-error';

/**
 * Account preferences (Product Owner mock, 14 December 2026).
 *
 * The profile is the only preference the platform stores today: display name, bio and language
 * (`PATCH /api/v1/me`, SN-API-009). The mock's learning goals, topic choices and notification
 * switches have no stored field and no delivery setting, so they are not drawn: a switch that saves
 * nothing would be a false control. They arrive with the notification-preferences work.
 */

const LANGUAGES = [
  { value: 'en-NG', label: 'English (Nigeria)' },
  { value: 'en-GB', label: 'English (United Kingdom)' },
  { value: 'en-US', label: 'English (United States)' },
] as const;

export function PreferencesForm({
  initialDisplayName,
  initialBio,
  initialLocale,
}: {
  initialDisplayName: string;
  initialBio: string;
  initialLocale: string;
}) {
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [bio, setBio] = useState(initialBio);
  const [locale, setLocale] = useState(initialLocale);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [message, setMessage] = useState('');

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setStatus('saving');
    setFields({});
    setMessage('');

    try {
      const response = await fetch('/api/v1/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName, bio, locale }),
      });

      if (response.ok) {
        setStatus('saved');
        setMessage('Preferences saved.');
        return;
      }

      const body = (await response.json().catch(() => null)) as
        | { error?: { message?: string; fields?: Record<string, string> } }
        | null;
      setFields(body?.error?.fields ?? {});
      setMessage(body?.error?.message ?? 'Could not save your preferences.');
      setStatus('error');
      focusFirstInvalid(formElement, body?.error?.fields ?? {});
    } catch {
      setMessage('Could not save your preferences. Check your connection and try again.');
      setStatus('error');
    }
  }

  return (
    <form onSubmit={save} className="space-y-5">
      <section aria-labelledby="pref-details" className="rounded-2xl border border-white/10 bg-surface-raised/70 p-5 sm:p-6">
        <h2 id="pref-details" className="flex items-center gap-2 text-lg font-bold text-ink-primary">
          <span aria-hidden="true" className="text-violet-accent">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="12" cy="8" r="3.4" />
              <path strokeLinecap="round" d="M5 20a7 7 0 0 1 14 0" />
            </svg>
          </span>
          Your Details
        </h2>
        <p className="mt-1 text-sm text-ink-secondary">How your name appears on your profile and in discussions.</p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="displayName" className="text-sm font-medium text-ink-primary">
              Display name
            </label>
            <input
              id="displayName"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              minLength={2}
              maxLength={80}
              required
              className="mt-2 w-full rounded-2xl border border-white/10 bg-surface-overlay/40 px-4 py-3 text-sm text-ink-primary outline-none focus:border-violet-accent/70"
              {...fieldA11y('displayName', fields.displayName)}
            />
            <FieldError field="displayName" message={fields.displayName} />
          </div>
          <div>
            <label htmlFor="locale" className="text-sm font-medium text-ink-primary">
              Language
            </label>
            <select
              id="locale"
              value={locale}
              onChange={(event) => setLocale(event.target.value)}
              className="mt-2 w-full rounded-2xl border border-white/10 bg-surface-overlay/40 px-4 py-3 text-sm text-ink-primary outline-none focus:border-violet-accent/70"
              {...fieldA11y('locale', fields.locale)}
            >
              {LANGUAGES.map((language) => (
                <option key={language.value} value={language.value} className="bg-surface-raised">
                  {language.label}
                </option>
              ))}
            </select>
            <FieldError field="locale" message={fields.locale} />
          </div>
        </div>

        <div className="mt-4">
          <label htmlFor="bio" className="text-sm font-medium text-ink-primary">
            About you
          </label>
          <textarea
            id="bio"
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            maxLength={1000}
            className="mt-2 min-h-24 w-full rounded-2xl border border-white/10 bg-surface-overlay/40 px-4 py-3 text-sm text-ink-primary outline-none focus:border-violet-accent/70"
            {...fieldA11y('bio', fields.bio)}
          />
          <p className="mt-1 text-xs text-ink-muted">{bio.length}/1000 characters</p>
          <FieldError field="bio" message={fields.bio} />
        </div>
      </section>

      {message && (
        <p role="status" className={status === 'saved' ? 'text-sm text-ink-secondary' : 'text-sm text-red-400'}>
          {message}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 rounded-full border border-violet-accent/50 px-6 py-3 text-sm font-semibold text-ink-primary transition-colors hover:border-violet-accent hover:bg-violet-accent/10"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 12H5m6-6-6 6 6 6" />
          </svg>
          Back
        </Link>
        <button
          type="submit"
          disabled={status === 'saving'}
          className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(95deg,#FF7A18_0%,#C026D3_55%,#7C3AED_100%)] px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-violet-accent/25 disabled:opacity-70"
        >
          {status === 'saving' ? 'Saving…' : 'Save Preferences'}
          <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
          </svg>
        </button>
      </div>
    </form>
  );
}
