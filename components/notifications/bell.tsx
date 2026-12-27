'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

type Item = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  linkPath: string | null;
  readAt: string | null;
  createdAt: string;
};

function when(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const minutes = Math.max(1, Math.round((Date.now() - date.getTime()) / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/**
 * Top-bar bell (Product Owner's learner mock, 14 December 2026): the unread count sits on the bell,
 * a click opens a panel of the newest notifications, a row opens that notification's own page, and
 * "View all notifications" opens the notifications page.
 */
export function NotificationBell() {
  const [unread, setUnread] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Item[] | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadCount() {
      try {
        const response = await fetch('/api/v1/me/notifications?limit=1', { cache: 'no-store' });
        if (!response.ok) return;
        const body = (await response.json()) as { data?: { unreadCount?: number } };
        if (!cancelled) setUnread(body.data?.unreadCount ?? 0);
      } catch {
        // The bell is a convenience; a transient failure must not break the shell.
      }
    }
    void loadCount();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setItems(null);
    async function loadList() {
      try {
        const response = await fetch('/api/v1/me/notifications?limit=6', { cache: 'no-store' });
        if (!response.ok) {
          if (!cancelled) setItems([]);
          return;
        }
        const body = (await response.json()) as { data?: { items?: Item[]; unreadCount?: number } };
        if (cancelled) return;
        setItems(body.data?.items ?? []);
        setUnread(body.data?.unreadCount ?? 0);
      } catch {
        if (!cancelled) setItems([]);
      }
    }
    void loadList();

    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setOpen(false);
      triggerRef.current?.focus();
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      cancelled = true;
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="notification-panel"
        aria-label={unread ? `${unread} unread notifications` : 'Notifications'}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-secondary transition-colors hover:text-ink-primary"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M14.5 18.5a2.5 2.5 0 0 1-5 0m9-1.5-1.7-2.8a5 5 0 0 1-.8-2.7V9a4 4 0 1 0-8 0v2.5a5 5 0 0 1-.8 2.7L5.5 17h13Z"
          />
        </svg>
        {unread !== null && unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-[1.1rem] items-center justify-center rounded-full bg-[#EF4444] px-1 text-[10px] font-semibold leading-4 text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          id="notification-panel"
          className="fixed left-3 right-3 top-16 z-30 max-h-[70vh] overflow-hidden rounded-2xl border border-surface-line bg-surface-raised shadow-2xl sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80 sm:max-h-80"
        >
          <div className="flex items-center justify-between border-b border-surface-line px-4 py-3">
            <p className="text-sm font-semibold text-ink-primary">Notifications</p>
            {unread !== null && unread > 0 && (
              <span className="rounded-full bg-[#EF4444]/15 px-2 py-0.5 text-[10px] font-semibold text-[#FCA5A5]">
                {unread} unread
              </span>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto">
            {items === null ? (
              <p className="px-4 py-6 text-center text-xs text-ink-muted">Loading…</p>
            ) : items.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-ink-secondary">You have no notifications yet.</p>
            ) : (
              <ul className="divide-y divide-surface-line/70">
                {items.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/notifications/${item.id}`}
                      onClick={() => setOpen(false)}
                      className="flex gap-3 px-4 py-3 transition-colors hover:bg-surface-overlay/70"
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.readAt === null ? 'bg-[#38BDF8]' : 'bg-surface-line'}`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate text-xs ${item.readAt === null ? 'font-semibold text-ink-primary' : 'text-ink-secondary'}`}>
                          {item.title}
                        </span>
                        {item.body && <span className="mt-0.5 line-clamp-2 block text-[11px] text-ink-muted">{item.body}</span>}
                      </span>
                      <span className="shrink-0 text-[10px] text-ink-muted">{when(item.createdAt)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="block border-t border-surface-line px-4 py-3 text-center text-xs font-semibold text-[#C4B5FD] transition-colors hover:bg-surface-overlay/70"
          >
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
