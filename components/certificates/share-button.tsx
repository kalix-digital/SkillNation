'use client';

import { useState } from 'react';

/**
 * Copies the certificate's public verification link (P8-47). The Web Share sheet is used where the
 * browser offers one; otherwise the link is copied and the button says so.
 */
export function ShareButton({
  url,
  label = 'Share Certificate',
  className = 'btn-primary !py-3',
}: {
  url: string;
  label?: string;
  className?: string;
}) {
  const [message, setMessage] = useState<string | null>(null);

  async function share(): Promise<void> {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({ title: 'My SkillNation certificate', url });
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setMessage('Link copied');
        window.setTimeout(() => setMessage(null), 2500);
        return;
      }
      setMessage('Copy this link: ' + url);
    } catch {
      setMessage('Could not share. Copy the link from the address bar.');
    }
  }

  return (
    <span className="inline-flex flex-col items-stretch gap-1">
      <button type="button" onClick={share} className={className}>
        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <path strokeLinecap="round" d="m8.6 10.7 6.8-4M8.6 13.3l6.8 4" />
        </svg>
        {message ?? label}
      </button>
      <span role="status" aria-live="polite" className="text-center text-xs text-ink-secondary">
        {message && (message === 'Link copied' || message.startsWith('Copy this link')) ? '' : ''}
      </span>
    </span>
  );
}
