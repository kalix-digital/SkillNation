'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Marks notifications read once the reader is on the page that shows them (SN-FS-OTH-001 s7). It
 * runs in the browser, so a page read never writes during a server render.
 */
export function MarkRead({ ids, refresh = false }: { ids?: string[]; refresh?: boolean }) {
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const response = await fetch('/api/v1/me/notifications', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(ids ? { ids } : {}),
        });
        if (response.ok && refresh && !cancelled) router.refresh();
      } catch {
        // A failed read receipt is not worth an error message; the record stays unread.
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [ids, refresh, router]);

  return null;
}
