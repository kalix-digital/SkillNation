'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';

function VerifyRunner() {
  const params = useSearchParams();
  const tokenHash = params.get('token_hash') ?? '';
  const [state, setState] = useState<'pending' | 'done' | 'error'>('pending');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!tokenHash) {
      setState('error');
      setMessage('This verification link is missing its token. Request a new email.');
      return;
    }
    let cancelled = false;
    (async () => {
      const response = await fetch('/api/v1/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tokenHash }),
      });
      if (cancelled) return;
      if (response.ok) {
        setState('done');
        return;
      }
      const body = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
      setMessage(body.error?.message ?? 'This link has expired.');
      setState('error');
    })();
    return () => {
      cancelled = true;
    };
  }, [tokenHash]);

  if (state === 'pending') {
    return <p className="mt-6 text-sm text-ink-secondary">Verifying your email…</p>;
  }

  if (state === 'done') {
    return (
      <div className="mt-6 space-y-4">
        <div
          role="status"
          className="rounded-card border border-surface-line bg-surface-raised p-6 text-sm text-ink-secondary"
        >
          Your email is verified and you are signed in.
        </div>
        <Link className="btn-primary" href="/courses">Browse courses</Link>
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-4">
      <p role="alert" className="text-sm text-red-400">
        {message}
      </p>
      <Link className="btn-ghost" href="/login">Back to sign in</Link>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <div className="mx-auto w-full max-w-md px-6 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">Email verification</h1>
      <Suspense fallback={<p className="mt-6 text-sm text-ink-muted">Loading…</p>}>
        <VerifyRunner />
      </Suspense>
    </div>
  );
}
