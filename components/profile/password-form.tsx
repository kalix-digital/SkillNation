'use client';

import { useState } from 'react';

/** Password change (SN-FS-SM-F07, SN-API-010) using the existing endpoint and policy. */
export function PasswordForm() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [message, setMessage] = useState('');

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setMessage('');

    if (password !== confirm) {
      setStatus('error');
      setMessage('The two passwords do not match.');
      return;
    }

    setStatus('saving');
    try {
      const response = await fetch('/api/v1/me/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });

      if (response.ok) {
        setStatus('saved');
        setMessage('Password changed.');
        setPassword('');
        setConfirm('');
        return;
      }

      const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      setStatus('error');
      setMessage(body?.error?.message ?? 'Could not change your password.');
    } catch {
      setStatus('error');
      setMessage('Could not change your password. Check your connection and try again.');
    }
  }

  return (
    <form onSubmit={save} className="mt-6 space-y-4 rounded-card border border-surface-line bg-surface-raised p-6">
      <h2 className="text-lg font-semibold tracking-tight">Password</h2>

      <div>
        <label htmlFor="newPassword" className="text-sm font-medium">
          New password
        </label>
        <input
          id="newPassword"
          type="password"
          autoComplete="new-password"
          className="mt-2 w-full rounded-xl border border-line-strong bg-surface-raised px-4 py-2.5 text-sm"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        <p className="mt-1 text-xs text-ink-muted">At least 8 characters with a letter and a number.</p>
      </div>

      <div>
        <label htmlFor="confirmPassword" className="text-sm font-medium">
          Confirm new password
        </label>
        <input
          id="confirmPassword"
          type="password"
          autoComplete="new-password"
          className="mt-2 w-full rounded-xl border border-line-strong bg-surface-raised px-4 py-2.5 text-sm"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          required
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn-ghost !py-2.5" disabled={status === 'saving'}>
          {status === 'saving' ? 'Saving…' : 'Change password'}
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
