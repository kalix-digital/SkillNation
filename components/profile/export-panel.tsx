'use client';

import { useState } from 'react';

/** Data export panel (SN-FS-SM-F13): one machine-readable export per 24 hours. */
export function ExportPanel() {
  const [status, setStatus] = useState<'idle' | 'fetching' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  async function download() {
    setStatus('fetching');
    setMessage('');

    try {
      const response = await fetch('/api/v1/me/export', { cache: 'no-store' });

      if (response.status === 429) {
        const retryAfter = Number(response.headers.get('Retry-After') ?? '');
        setStatus('error');
        setMessage(
          Number.isFinite(retryAfter) && retryAfter > 0
            ? `You can export again in about ${Math.ceil(retryAfter / 3600)} hour(s).`
            : 'You can export once every 24 hours.',
        );
        return;
      }

      if (!response.ok) {
        setStatus('error');
        setMessage('Could not build your export. Try again later.');
        return;
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `skillnation-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      setStatus('done');
      setMessage('Your export has been downloaded.');
    } catch {
      setStatus('error');
      setMessage('Could not build your export. Check your connection and try again.');
    }
  }

  return (
    <section className="mt-6 rounded-card border border-surface-line bg-surface-raised p-6">
      <h2 className="text-lg font-semibold tracking-tight">Your data</h2>
      <p className="mt-2 text-sm text-ink-secondary">
        Download your profile, enrolments and learning progress as a JSON file. Exports are limited to one
        every 24 hours.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className="btn-ghost !py-2.5" onClick={download} disabled={status === 'fetching'}>
          {status === 'fetching' ? 'Preparing…' : 'Download my data'}
        </button>
        {message && (
          <p role="status" className={status === 'done' ? 'text-sm text-ink-secondary' : 'text-sm text-red-400'}>
            {message}
          </p>
        )}
      </div>
    </section>
  );
}
