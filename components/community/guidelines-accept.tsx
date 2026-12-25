'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

/**
 * Accept the current Community Guidelines version (SN-API-197, SN-FS-COM-001 §5). The composer
 * appears after acceptance; the database records one acceptance per account per version.
 */
export function GuidelinesAccept({ version }: { version: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function accept() {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const response = await fetch('/api/v1/community/guidelines/accept', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ version }),
      });
      const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!response.ok) {
        setError(body?.error?.message ?? 'The guidelines acceptance was not recorded. Please try again.');
        setPending(false);
        return;
      }
      setDone(true);
      router.refresh();
    } catch {
      setError('The guidelines acceptance was not recorded. Check your connection and try again.');
      setPending(false);
    }
  }

  return (
    <div className="rounded-xl border border-surface-line/60 bg-surface-raised p-4 text-sm">
      <p className="font-semibold text-ink-primary">Accept the Community Guidelines before you post</p>
      <p className="mt-1 text-ink-secondary">
        Read the <Link href="/community-guidelines" className="underline">Community Guidelines and Moderation Policy</Link>{' '}
        (version {version}). One acceptance covers this version; a new version needs a new acceptance.
      </p>
      <button
        type="button"
        onClick={() => void accept()}
        disabled={pending || done}
        className="mt-3 rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
      >
        {done ? 'Guidelines accepted' : pending ? 'Saving…' : 'Accept the Community Guidelines'}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-ember-from">
          {error}
        </p>
      )}
    </div>
  );
}
