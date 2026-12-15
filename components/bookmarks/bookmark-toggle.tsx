'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';

type Kind = 'course' | 'instructor' | 'article';

function BookmarkIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.5 4h11a1 1 0 0 1 1 1v15l-6.5-4-6.5 4V5a1 1 0 0 1 1-1Z" />
    </svg>
  );
}

/**
 * Save / remove bookmark control (P8-48).
 *
 * It posts to `/api/v1/me/bookmarks`, so the same button works on a dynamic page, the bookmark
 * list and the static blog post pages. An unsigned visitor is sent to the sign-in page and comes
 * back to the same page. When `initialActive` is not given (a static page), the button asks the
 * server for the saved state after mount.
 */
export function BookmarkToggle({
  kind,
  targetId,
  nextPath,
  initialActive,
  variant = 'pill',
  label = 'Save to bookmarks',
}: {
  kind: Kind;
  targetId: string;
  nextPath: string;
  initialActive?: boolean;
  variant?: 'pill' | 'ribbon';
  label?: string;
}) {
  const router = useRouter();
  const [active, setActive] = useState(initialActive ?? false);
  const [busy, setBusy] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (initialActive !== undefined) {
      setActive(initialActive);
      return;
    }
    let cancelled = false;
    fetch(
      `/api/v1/me/bookmarks?kind=${encodeURIComponent(kind)}&targetId=${encodeURIComponent(targetId)}`,
      { cache: 'no-store' },
    )
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { bookmarked?: unknown } | null) => {
        if (!cancelled && data && typeof data.bookmarked === 'boolean') setActive(data.bookmarked);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [initialActive, kind, targetId]);

  async function toggle() {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch('/api/v1/me/bookmarks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, targetId }),
      });
      if (response.status === 401) {
        window.location.href = `/login?next=${encodeURIComponent(nextPath)}`;
        return;
      }
      const data = (await response.json().catch(() => null)) as { bookmarked?: unknown } | null;
      if (response.ok && data && typeof data.bookmarked === 'boolean') {
        setActive(data.bookmarked);
        startTransition(() => router.refresh());
      }
    } catch {
      // A failed call leaves the current state in place; the learner can try again.
    } finally {
      setBusy(false);
    }
  }

  if (variant === 'ribbon') {
    return (
      <button
        type="button"
        onClick={toggle}
        disabled={busy || pending}
        aria-pressed={active}
        aria-label={active ? 'Remove bookmark' : 'Save to bookmarks'}
        title={active ? 'Remove bookmark' : 'Save to bookmarks'}
        className={`absolute right-3 top-0 z-10 inline-flex h-9 w-7 items-start justify-center rounded-b-lg pt-1.5 shadow-md transition-colors disabled:opacity-60 ${
          active ? 'bg-[#F97316] text-white' : 'bg-surface-overlay text-ink-secondary hover:text-white'
        }`}
      >
        <BookmarkIcon filled={active} />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy || pending}
      aria-pressed={active}
      className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-60 ${
        active
          ? 'border-violet-accent/70 bg-violet-accent/20 text-white'
          : 'border-white/25 text-ink-primary hover:border-white/50'
      }`}
    >
      <BookmarkIcon filled={active} />
      {busy || pending ? 'Saving…' : active ? 'Saved' : label}
    </button>
  );
}
