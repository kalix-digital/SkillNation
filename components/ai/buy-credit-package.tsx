'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

/**
 * Buy control on `/ai/credits` (SN-FS-AIC-001 F02, SN-API-163).
 *
 * It sends only the package id and one idempotency key per click to the purchase route, then hands
 * the learner to the existing `/checkout/{reference}` page. No amount, currency or credit count is
 * sent; the server snapshots the package. There is no transfer or cash-out control.
 */
export function BuyCreditPackage({
  packageId,
  creditsLabel,
  priceLabel,
}: {
  packageId: string;
  creditsLabel: string;
  priceLabel: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function buy() {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const response = await fetch('/api/v1/ai/credits/purchase', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ packageId, idempotencyKey: crypto.randomUUID() }),
      });
      const body = (await response.json().catch(() => null)) as {
        data?: { reference?: string };
        error?: { message?: string };
      } | null;
      const reference = body?.data?.reference;
      if (!response.ok || !reference) {
        setError(body?.error?.message ?? 'Checkout could not be started. Please try again.');
        setPending(false);
        return;
      }
      router.push(`/checkout/${encodeURIComponent(reference)}`);
    } catch {
      setError('Checkout could not be started. Check your connection and try again.');
      setPending(false);
    }
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={buy}
        disabled={pending}
        aria-label={`Buy ${creditsLabel} for ${priceLabel}`}
        className="btn-primary w-full !py-2.5 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? 'Starting checkout…' : `Buy for ${priceLabel}`}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-xs text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
