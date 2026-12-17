'use client';

import { useState } from 'react';

type AccessResponse = {
  data?: { type?: 'download' | 'external'; url?: string; expiresAt?: string | null };
  error?: { message?: string };
};

/**
 * Public Library access action (SN-FS-LIB-001 F08/F09, §7).
 *
 * Calls POST /api/v1/library/{slug}/download, which records the access count server-side and
 * returns either a 5-minute signed URL or the https external target. Hosted files open through a
 * new tab and external links open with noopener/noreferrer, as the spec requires.
 */
export function ResourceAccess({
  slug,
  resourceType,
  fileName,
}: {
  slug: string;
  resourceType: string;
  fileName?: string | null;
}) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const external = resourceType === 'external_link';

  async function openResource() {
    setStatus('loading');
    setMessage('');

    // Open a blank external tab inside the click gesture. Assigning opener = null before the URL
    // is set gives the same isolation as rel="noopener noreferrer" without losing the pop-up.
    let popup: Window | null = null;
    if (external) {
      popup = window.open('about:blank', '_blank');
      if (popup) popup.opener = null;
    }

    try {
      const response = await fetch(`/api/v1/library/${encodeURIComponent(slug)}/download`, {
        method: 'POST',
        headers: { Accept: 'application/json' },
      });
      const body = (await response.json().catch(() => null)) as AccessResponse | null;
      const url = body?.data?.url;
      if (!response.ok || !url) {
        if (popup) popup.close();
        setMessage(body?.error?.message ?? 'Could not open this resource. Try again or report it.');
        setStatus('error');
        return;
      }

      if (body?.data?.type === 'external') {
        if (popup) {
          popup.location.href = url;
        } else {
          window.open(url, '_blank', 'noopener,noreferrer');
        }
      } else {
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        if (fileName) anchor.download = fileName;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      }
      setStatus('idle');
    } catch {
      if (popup) popup.close();
      setMessage('Could not open this resource. Check your connection and try again.');
      setStatus('error');
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={openResource}
        disabled={status === 'loading'}
        className="btn-primary w-full !py-3 text-sm disabled:cursor-not-allowed disabled:opacity-60"
      >
        {status === 'loading'
          ? 'Preparing…'
          : external
            ? 'Open resource'
            : 'Download'}
      </button>
      {external && (
        <p className="mt-2 text-xs text-ink-muted">Opens in a new tab.</p>
      )}
      {status === 'error' && message && (
        <div role="alert" className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
          <p>{message}</p>
          <p className="mt-1">
            <a
              href={`/contact?resource=${encodeURIComponent(slug)}`}
              className="font-semibold underline"
            >
              Report a resource
            </a>
          </p>
        </div>
      )}
    </div>
  );
}

export function CopyLibraryLink({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const url = `${window.location.origin}/library/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this link:', url);
    }
  }

  return (
    <button type="button" onClick={copy} className="btn-ghost w-full !py-2 text-xs">
      {copied ? 'Link copied' : 'Copy link'}
    </button>
  );
}
