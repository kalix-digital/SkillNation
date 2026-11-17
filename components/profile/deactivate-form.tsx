'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

/** Self-service account deactivation (SN-FS-SM-F12). Blocks login and retains records per policy. */
export function DeactivateForm() {
  const router = useRouter();
  const [confirmed, setConfirmed] = useState(false);
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle');
  const [message, setMessage] = useState('');

  async function deactivate(event: React.FormEvent) {
    event.preventDefault();
    if (!confirmed) {
      setMessage('Tick the box to confirm deactivation.');
      setStatus('error');
      return;
    }

    setStatus('saving');
    setMessage('');

    try {
      const response = await fetch('/api/v1/me/deactivate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: true }),
      });

      if (response.ok) {
        router.push('/login?deactivated=1');
        router.refresh();
        return;
      }

      const body = (await response.json().catch(() => null)) as
        | { error?: { message?: string; fields?: Record<string, string> } }
        | null;
      setMessage(body?.error?.fields?.confirm ?? body?.error?.message ?? 'Could not deactivate your account.');
      setStatus('error');
    } catch {
      setMessage('Could not deactivate your account. Check your connection and try again.');
      setStatus('error');
    }
  }

  return (
    <section className="mt-8 rounded-card border border-red-900/40 bg-surface-raised p-6">
      <h2 className="text-lg font-semibold text-red-200">Deactivate account</h2>
      <p className="mt-2 text-sm text-ink-secondary">
        Deactivating your account signs you out and stops you signing in. Your learning and account records are
        kept in line with platform policy.
      </p>

      <form onSubmit={deactivate} className="mt-4 space-y-4">
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
          />
          <span>I understand this will deactivate my account and block sign-in.</span>
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={status === 'saving'}
            className="rounded-xl border border-red-700/60 px-4 py-2.5 text-sm font-medium text-red-200 hover:bg-red-950/30 disabled:opacity-60"
          >
            {status === 'saving' ? 'Deactivating…' : 'Deactivate account'}
          </button>
          {message && (
            <p role="status" className="text-sm text-red-400">
              {message}
            </p>
          )}
        </div>
      </form>
    </section>
  );
}