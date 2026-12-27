'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

type AvatarMenuProps = {
  displayName: string;
  email: string;
};

function initialsFor(name: string, email: string): string {
  const source = (name || email).trim();
  const parts = source.split(/\s+/).filter(Boolean);
  const letters = parts.map((part) => part[0]).filter(Boolean).slice(0, 2);
  return (letters.join('') || 'SN').toUpperCase();
}

export function AvatarMenu({ displayName, email }: AvatarMenuProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const initials = initialsFor(displayName, email);

  useEffect(() => {
    if (!open) return;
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
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function signOut() {
    setBusy(true);
    try {
      await fetch('/api/v1/auth/logout', { method: 'POST' });
    } finally {
      setOpen(false);
      router.push('/');
      router.refresh();
    }
  }

  return (
    <>
      <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="account-menu"
        aria-label="Account menu"
        className="flex h-9 w-9 items-center justify-center rounded-full bg-ember-from text-xs font-semibold text-white transition-transform hover:-translate-y-0.5"
      >
        {initials}
      </button>
      {open && (
        <div
          id="account-menu"
          className="absolute right-0 z-30 mt-2 w-56 rounded-card border border-surface-line bg-surface-raised p-2 shadow-xl"
        >
          <div className="border-b border-surface-line px-3 py-2">
            <p className="truncate text-sm font-medium text-ink-primary">{displayName || 'Learner'}</p>
            <p className="truncate text-xs text-ink-muted">{email}</p>
          </div>
          <Link
            href="/profile"
            className="mt-1 block rounded-lg px-3 py-2 text-sm text-ink-secondary hover:bg-surface-overlay hover:text-ink-primary"
            onClick={() => setOpen(false)}
          >
            Profile and settings
          </Link>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setConfirmOpen(true);
            }}
            disabled={busy}
            className="block w-full rounded-lg px-3 py-2 text-left text-sm text-ink-secondary hover:bg-surface-overlay hover:text-ink-primary disabled:opacity-60"
          >
            {busy ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      )}
      </div>

      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Confirm sign out">
          <div className="w-full max-w-sm rounded-2xl border border-surface-line bg-surface-raised p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-ink-primary">Sign out?</h2>
            <p className="mt-2 text-sm text-ink-secondary">Are you sure you want to sign out?</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="btn-ghost !py-2" onClick={() => setConfirmOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn-primary !py-2" onClick={() => void signOut()} disabled={busy}>
                {busy ? 'Signing out…' : 'Sign out'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
