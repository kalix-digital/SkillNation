'use client';

import { useState } from 'react';

export function DateOfBirthForm({ initialDateOfBirth }: { initialDateOfBirth: string | null }) {
  const [dateOfBirth, setDateOfBirth] = useState(initialDateOfBirth ?? '');
  const [guardianConsent, setGuardianConsent] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(initialDateOfBirth);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch('/api/v1/account/age', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dateOfBirth, guardianConsent }),
      });
      if (response.ok) {
        setSaved(dateOfBirth);
        setMessage('Date of birth saved.');
        setPending(false);
        return;
      }
      const body = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
      setMessage(body.error?.message ?? 'Could not save your date of birth.');
      setPending(false);
    } catch {
      setMessage('Could not save your date of birth.');
      setPending(false);
    }
  }

  return (
    <section className="mt-6 rounded-card border border-surface-line bg-surface-raised p-6">
      <h2 className="text-lg font-semibold">Date of birth</h2>
      <p className="mt-1 text-xs text-ink-muted">
        Used to confirm you are old enough to use AI. Stored once and can be updated.
      </p>
      <form onSubmit={onSubmit} className="mt-4 space-y-4">
        <label className="block text-sm font-semibold text-ink-secondary" htmlFor="profile-dateOfBirth">
          Date of birth
        </label>
        <input
          id="profile-dateOfBirth"
          type="date"
          required
          value={dateOfBirth}
          onChange={(event) => setDateOfBirth(event.target.value)}
          className="w-full rounded-xl border border-white/15 bg-surface-base px-3 py-2 text-sm text-ink-primary"
        />
        <label className="flex items-center gap-2 text-sm text-ink-secondary">
          <input
            type="checkbox"
            checked={guardianConsent}
            onChange={(event) => setGuardianConsent(event.target.checked)}
          />
          I have permission from a parent or guardian (required if you are under 18).
        </label>
        {saved && <p className="text-xs text-ink-muted">Current: {saved}</p>}
        {message && <p className="text-sm text-emerald-300">{message}</p>}
        <button
          type="submit"
          disabled={pending || !dateOfBirth}
          className="rounded-full bg-violet-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? 'Saving…' : saved ? 'Update' : 'Save'}
        </button>
      </form>
    </section>
  );
}
