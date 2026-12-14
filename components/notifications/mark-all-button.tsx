'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

/** "Mark all as read" on the notifications page (SN-FS-OTH-001 s7). */
export function MarkAllButton({ disabled }: { disabled: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function markAll() {
    setBusy(true);
    try {
      await fetch('/api/v1/me/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void markAll()}
      disabled={disabled || busy}
      className="rounded-full border border-surface-line px-4 py-2 text-xs font-semibold text-ink-secondary transition-colors hover:text-ink-primary disabled:opacity-50"
    >
      {busy ? 'Marking…' : 'Mark all as read'}
    </button>
  );
}
