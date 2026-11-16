'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

type Item = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  linkPath: string | null;
  readAt: string | null;
  createdAt: string;
};

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** Dashboard list of in-app notifications (SN-FS-OTH-001 s7). Unread items are marked read on view. */
export function NotificationList() {
  const [items, setItems] = useState<Item[] | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch('/api/v1/me/notifications?limit=20', { cache: 'no-store' });
        if (!response.ok) {
          if (!cancelled) setItems([]);
          return;
        }
        const body = (await response.json()) as { data?: { items?: Item[]; unreadCount?: number } };
        const loaded = body.data?.items ?? [];
        if (cancelled) return;
        setItems(loaded);

        if ((body.data?.unreadCount ?? 0) > 0) {
          await fetch('/api/v1/me/notifications', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
          });
          if (!cancelled) {
            const now = new Date().toISOString();
            setItems((current) => current?.map((item) => ({ ...item, readAt: item.readAt ?? now })) ?? current);
          }
        }
      } catch {
        if (!cancelled) setItems([]);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section id="notifications" className="mt-12 scroll-mt-24">
      <h2 className="text-2xl font-semibold tracking-tight">Notifications</h2>
      {items === null ? (
        <p className="mt-4 text-sm text-ink-muted">Loading notifications…</p>
      ) : items.length === 0 ? (
        <p className="mt-4 text-sm text-ink-secondary">You have no notifications yet.</p>
      ) : (
        <ul className="mt-5 space-y-3">
          {items.map((item) => {
            const unread = item.readAt === null;
            const inner = (
              <div
                className={`rounded-card border px-4 py-3 ${
                  unread ? 'border-ember-from/40 bg-surface-raised' : 'border-surface-line bg-surface-raised/60'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className={`text-sm ${unread ? 'font-semibold text-ink-primary' : 'font-medium text-ink-secondary'}`}>
                      {item.title}
                    </p>
                    {item.body && <p className="mt-1 text-sm text-ink-secondary">{item.body}</p>}
                  </div>
                  <span className="shrink-0 text-xs text-ink-muted">{formatWhen(item.createdAt)}</span>
                </div>
              </div>
            );

            return (
              <li key={item.id}>
                {item.linkPath ? (
                  <Link href={item.linkPath} className="block transition-opacity hover:opacity-90">
                    {inner}
                  </Link>
                ) : (
                  inner
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
