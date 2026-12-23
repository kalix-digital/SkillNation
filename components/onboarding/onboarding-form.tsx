'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function OnboardingForm() {
  const router = useRouter();
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [guardianConsent, setGuardianConsent] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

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
        router.push('/dashboard');
        router.refresh();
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
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block text-sm font-semibold text-ink-secondary" htmlFor="dateOfBirth">
        Date of birth
      </label>
      <input
        id="dateOfBirth"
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

      {message && <p role="alert" className="text-sm text-red-400">{message}</p>}

      <button
        type="submit"
        disabled={pending || !dateOfBirth}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(95deg,#FF7A18_0%,#C026D3_55%,#7C3AED_100%)] px-6 py-3.5 text-sm font-bold text-white disabled:opacity-60"
      >
        {pending ? 'Saving…' : 'Save and continue'}
      </button>
    </form>
  );
}
