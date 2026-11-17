'use client';

import { useState } from 'react';
import { FieldError, fieldA11y, focusFirstInvalid } from '../forms/field-error';

/** Profile management (SN-FS-SM-F07, SN-UIS-001 s5: display name, bio, locale). */
export function ProfileForm({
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

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const formElement = event.currentTarget as HTMLFormElement;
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
        setMessage('Profile saved.');
        return;
      }

      const body = (await response.json().catch(() => null)) as
        | { error?: { message?: string; fields?: Record<string, string> } }
        | null;
      setFields(body?.error?.fields ?? {});
      setMessage(body?.error?.message ?? 'Could not save your profile.');
      setStatus('error');
      focusFirstInvalid(formElement, body?.error?.fields ?? {});
    } catch {
      setMessage('Could not save your profile. Check your connection and try again.');
      setStatus('error');
    }
  }

  return (
    <form onSubmit={save} className="mt-8 space-y-4 rounded-card border border-surface-line bg-surface-raised p-6">
      <div>
        <label htmlFor="displayName" className="text-sm font-medium">
          Display name
        </label>
        <input
          id="displayName"
          className="mt-2 w-full rounded-xl border border-line-strong bg-surface-raised px-4 py-2.5 text-sm"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          maxLength={80}
          minLength={2}
          required
          {...fieldA11y('displayName', fields.displayName)}
        />
        <FieldError field="displayName" message={fields.displayName} />
      </div>

      <div>
        <label htmlFor="bio" className="text-sm font-medium">
          Bio
        </label>
        <textarea
          id="bio"
          className="mt-2 min-h-28 w-full rounded-xl border border-line-strong bg-surface-raised px-4 py-2.5 text-sm"
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          maxLength={1000}
          {...fieldA11y('bio', fields.bio)}
        />
        <p className="mt-1 text-xs text-ink-muted">{bio.length}/1000 characters</p>
        <FieldError field="bio" message={fields.bio} />
      </div>

      <div>
        <label htmlFor="locale" className="text-sm font-medium">
          Language
        </label>
        <select
          id="locale"
          className="mt-2 w-full rounded-xl border border-line-strong bg-surface-raised px-4 py-2.5 text-sm"
          value={locale}
          onChange={(event) => setLocale(event.target.value)}
          {...fieldA11y('locale', fields.locale)}
        >
          <option value="en-NG">English (Nigeria)</option>
          <option value="en-GB">English (United Kingdom)</option>
          <option value="en-US">English (United States)</option>
        </select>
        <FieldError field="locale" message={fields.locale} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn-primary !py-2.5" disabled={status === 'saving'}>
          {status === 'saving' ? 'Saving…' : 'Save profile'}
        </button>
        {message && (
          <p role="status" className={status === 'saved' ? 'text-sm text-ink-secondary' : 'text-sm text-red-400'}>
            {message}
          </p>
        )}
      </div>
    </form>
  );
}
