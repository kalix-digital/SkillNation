'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

/** Top-bar bell with unread count (SN-FS-OTH-001 s7, in-app channel). */
export function NotificationBell() {
  const [unread, setUnread] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch('/api/v1/me/notifications?limit=1', { cache: 'no-store' });
        if (response.status === 401) return; // no signed-in learner to notify
        if (!response.ok) return;
        const body = (await response.json()) as { data?: { unreadCount?: number } };
        if (!cancelled) setUnread(body.data?.unreadCount ?? 0);
      } catch {
        // The bell is a convenience; a transient failure must not break the shell.
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (unread === null) return null;

  return (
    <Link
      href="/dashboard#notifications"
      className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-secondary transition-colors hover:text-ink-primary"
      aria-label={unread > 0 ? `${unread} unread notifications` : 'Notifications'}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M14.5 18.5a2.5 2.5 0 0 1-5 0m9-1.5-1.7-2.8a5 5 0 0 1-.8-2.7V9a4 4 0 1 0-8 0v2.5a5 5 0 0 1-.8 2.7L5.5 17h13Z"
        />
      </svg>
      {unread > 0 && (
        <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-[1.1rem] items-center justify-center rounded-full bg-ember-from px-1 text-[10px] font-semibold leading-4 text-white">
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </Link>
  );
}
