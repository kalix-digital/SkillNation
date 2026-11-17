'use client';

import { useEffect, useState } from 'react';

const COOLDOWN_SECONDS = 60;

/**
 * Resend action for unverified accounts (SN-API-003, SN-UIS-001 s3.1: "Verify email" action with a
 * resend cooldown). The server enforces 3 per hour; the local cooldown keeps the UI honest and stops
 * double taps. The response is neutral, so success never reveals whether the address exists.
 */
export function ResendVerification({ email }: { email: string }) {
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function resend() {
    if (status === 'sending' || cooldown > 0) return;
    setStatus('sending');
    try {
      const response = await fetch('/api/v1/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (!response.ok) {
        setStatus('error');
        return;
      }
      setStatus('sent');
      setCooldown(COOLDOWN_SECONDS);
    } catch {
      setStatus('error');
    }
  }

  return (
    <div>
      <button
        type="button"
        className="btn-ghost !py-2 text-sm"
        onClick={resend}
        disabled={status === 'sending' || cooldown > 0}
      >
        {status === 'sending'
          ? 'Sending…'
          : cooldown > 0
            ? `Resend in ${cooldown}s`
            : 'Resend verification email'}
      </button>
      {status === 'sent' && (
        <p role="status" className="mt-1 text-xs text-ink-muted">
          Sent. Check your inbox and spam folder.
        </p>
      )}
      {status === 'error' && (
        <p role="alert" className="mt-1 text-xs text-red-400">
          Could not send right now. Try again shortly.
        </p>
      )}
    </div>
  );
}
