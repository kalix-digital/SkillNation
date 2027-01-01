'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

const FIELD =
  'mt-1 w-full rounded-xl border border-line-strong bg-surface-base px-4 py-2.5 text-sm text-ink-primary';

/** Access code entry, payment handoff and quiz start for a stand-alone link (SN-QZ-001 Phase 2). */
export function QuizLinkActions({
  token,
  requiresCode,
  codeVerified,
  paymentRequired,
  paid,
  priceLabel,
  canStart,
  inProgress,
}: {
  token: string;
  requiresCode: boolean;
  codeVerified: boolean;
  paymentRequired: boolean;
  paid: boolean;
  priceLabel: string | null;
  canStart: boolean;
  inProgress: boolean;
}) {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function post(url: string, body: unknown): Promise<Record<string, unknown> | null> {
    setError(null);
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    let payload: Record<string, unknown> = {};
    try {
      payload = (await response.json()) as Record<string, unknown>;
    } catch {
      payload = {};
    }
    if (!response.ok) {
      const failure = payload.error as { message?: string } | undefined;
      setError(failure?.message ?? 'The request could not be completed.');
      return null;
    }
    return payload;
  }

  async function verifyCode(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    setBusy(true);
    const payload = await post(`/api/v1/quiz-links/${token}/verify-code`, { code });
    setBusy(false);
    if (payload) {
      setCode('');
      router.refresh();
    }
  }

  async function start(): Promise<void> {
    setBusy(true);
    const payload = await post(`/api/v1/quiz-links/${token}/start`, {});
    setBusy(false);
    const attemptId = (payload?.data as { attemptId?: string } | undefined)?.attemptId;
    if (attemptId) router.push(`/quiz/${token}/attempt/${attemptId}`);
  }

  async function pay(): Promise<void> {
    setBusy(true);
    const payload = await post(`/api/v1/quiz-links/${token}/order`, {});
    setBusy(false);
    const reference = (payload?.data as { reference?: string } | undefined)?.reference;
    if (reference) router.push(`/checkout/${encodeURIComponent(reference)}`);
  }

  const needsCode = requiresCode && !codeVerified;

  return (
    <div className="mt-5 space-y-4">
      {needsCode && (
        <form onSubmit={verifyCode} className="max-w-sm">
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-white/60">Access code</span>
            <input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              required
              maxLength={32}
              autoComplete="off"
              className={FIELD}
            />
          </label>
          <button type="submit" disabled={busy} className="btn-primary mt-3 disabled:opacity-50">
            {busy ? 'Checking…' : 'Enter code'}
          </button>
        </form>
      )}

      {!needsCode && paymentRequired && !paid && (
        <div>
          {priceLabel && <p className="text-sm text-white/75">Price: {priceLabel}</p>}
          <button type="button" onClick={() => void pay()} disabled={busy} className="btn-primary mt-3 disabled:opacity-50">
            {busy ? 'Opening…' : 'Pay and continue'}
          </button>
        </div>
      )}

      {!needsCode && (!paymentRequired || paid) && canStart && (
        <button type="button" onClick={() => void start()} disabled={busy} className="btn-primary disabled:opacity-50">
          {busy ? 'Opening…' : inProgress ? 'Resume quiz' : 'Start quiz'}
        </button>
      )}

      {error && <p className="text-sm text-red-300">{error}</p>}
    </div>
  );
}
