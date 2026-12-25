'use client';

import { useState } from 'react';

/**
 * Toggle the one Helpful reaction on a post or comment (SN-API-194, SN-FS-COM-001 §4.3). An
 * author cannot mark their own content Helpful; the server refuses it, and the control is hidden.
 */
export function HelpfulButton({
  postId,
  commentId,
  active,
  count,
  disabled = false,
  disabledReason,
}: {
  postId?: string;
  commentId?: string;
  active: boolean;
  count: number;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const [isActive, setIsActive] = useState(active);
  const [total, setTotal] = useState(count);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function toggle() {
    if (pending) return;
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch('/api/v1/community/reactions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(postId ? { postId } : { commentId }),
      });
      const body = (await response.json().catch(() => null)) as {
        data?: { active?: boolean; count?: number };
        error?: { message?: string };
      } | null;
      if (!response.ok) {
        setMessage(body?.error?.message ?? 'The reaction was not saved. Please try again.');
        setPending(false);
        return;
      }
      setIsActive(body?.data?.active === true);
      setTotal(typeof body?.data?.count === 'number' ? body.data.count : total);
    } catch {
      setMessage('The reaction was not saved. Check your connection and try again.');
    }
    setPending(false);
  }

  if (disabled) {
    return (
      <span className="text-xs text-ink-secondary" title={disabledReason}>
        Helpful ({total})
      </span>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => void toggle()}
        disabled={pending}
        aria-pressed={isActive}
        aria-label={`Mark Helpful (${total})`}
        className={`rounded-full border px-3 py-1 text-xs font-semibold disabled:opacity-60 ${
          isActive
            ? 'border-violet-accent bg-violet-accent/15 text-ink-primary'
            : 'border-line-strong text-ink-secondary hover:border-ember-from hover:text-ink-primary'
        }`}
      >
        Helpful ({total})
      </button>
      {message && (
        <span role="status" className="text-xs text-ink-secondary">
          {message}
        </span>
      )}
    </span>
  );
}
