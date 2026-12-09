'use client';

import { useState } from 'react';

/**
 * F01/F02: the code and its link, with a copy button. The link is built from the code the server
 * returned, never stored: `/?ref=CODE` is the course-less form the spec names.
 */
export function ReferralCode({ code, link }: { code: string; link: string }) {
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  async function copy(value: string, which: 'code' | 'link') {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(which);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      // A browser that refuses clipboard access leaves the text selectable in the field.
      setCopied(null);
    }
  }

  return (
    <div className="mt-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-xs uppercase tracking-wide text-ink-muted" htmlFor="referral-code">
          Your code
        </label>
        <input
          id="referral-code"
          readOnly
          value={code}
          className="w-40 rounded-xl border border-line-strong bg-surface-raised px-3 py-2 font-mono text-lg tracking-[0.2em]"
        />
        <button type="button" className="btn-ghost !py-2 text-sm" onClick={() => copy(code, 'code')}>
          {copied === 'code' ? 'Copied' : 'Copy code'}
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-ink-muted">Link</span>
        <code className="max-w-full truncate rounded-lg bg-surface-raised px-2 py-1 text-xs">{link}</code>
        <button type="button" className="btn-ghost !py-2 text-sm" onClick={() => copy(link, 'link')}>
          {copied === 'link' ? 'Copied' : 'Copy link'}
        </button>
      </div>
      <p role="status" className="min-h-4 text-xs text-ink-muted">
        {copied ? 'Copied to the clipboard.' : ''}
      </p>
    </div>
  );
}
