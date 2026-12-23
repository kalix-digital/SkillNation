'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';

function ConfirmRunner() {
  const params = useSearchParams();
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const fromQuery = params.get('email');
    if (fromQuery) setEmail(fromQuery);
  }, [params]);

  async function resend() {
    if (!email || !email.includes('@')) {
      setStatus('error');
      setMessage('Enter the email address you registered with.');
      return;
    }
    setStatus('sending');
    setMessage('');
    try {
      const response = await fetch('/api/v1/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (response.ok || response.status === 204) {
        setStatus('sent');
        setMessage('We sent a new verification link. Open it to continue.');
        return;
      }
      const body = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
      setStatus('error');
      setMessage(body.error?.message ?? 'Could not resend the email. Try again shortly.');
    } catch {
      setStatus('error');
      setMessage('Could not resend the email. Try again shortly.');
    }
  }

  return (
    <AuthShell
      title="Confirm your email"
      subtitle="You must verify your email before you can use SkillNation."
      hero={
        <div className="max-w-md">
          <h2 className="text-3xl font-extrabold text-ink-primary">Check your inbox</h2>
          <p className="mt-3 text-sm text-ink-secondary">
            Open the verification link we sent you. You can request a new one below.
          </p>
        </div>
      }
    >
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-ink-secondary">
          We sent a verification link to your email address. Open the link to confirm your
          account. Until then, you cannot access your dashboard or courses.
        </p>

        <label className="block text-sm font-semibold text-ink-secondary" htmlFor="confirm-email">
          Email address
        </label>
        <input
          id="confirm-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="w-full rounded-xl border border-white/15 bg-surface-base px-3 py-2 text-sm text-ink-primary"
          placeholder="you@example.com"
        />

        {message && (
          <p
            role={status === 'error' ? 'alert' : 'status'}
            className={`text-sm ${status === 'error' ? 'text-red-400' : 'text-emerald-300'}`}
          >
            {message}
          </p>
        )}

        <button
          type="button"
          onClick={() => void resend()}
          disabled={status === 'sending'}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(95deg,#FF7A18_0%,#C026D3_55%,#7C3AED_100%)] px-6 py-3.5 text-sm font-bold text-white disabled:opacity-60"
        >
          {status === 'sending' ? 'Sending…' : 'Resend verification email'}
        </button>

        <p className="text-center text-sm text-ink-secondary">
          Already verified?{' '}
          <Link href="/login" className="font-semibold text-violet-accent hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}

export default function ConfirmEmailPage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-md px-6 py-16 text-sm text-ink-muted">Loading…</main>}>
      <ConfirmRunner />
    </Suspense>
  );
}
