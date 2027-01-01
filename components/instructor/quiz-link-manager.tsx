'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { QuizLink } from '@/modules/quiz';

const FIELD =
  'mt-1 w-full rounded-xl border border-line-strong bg-surface-base px-4 py-2.5 text-sm text-ink-primary';
const LABEL = 'text-xs font-semibold uppercase tracking-wide text-ink-muted';
const CARD = 'rounded-2xl border border-white/10 bg-surface-raised/80 p-5';
const BTN =
  'inline-flex items-center justify-center rounded-full bg-[linear-gradient(90deg,#A855F7_0%,#6D28D9_100%)] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50';
const GHOST =
  'inline-flex items-center justify-center rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-ink-primary hover:bg-surface-overlay disabled:opacity-50';

type LinkDraft = {
  linkId: string | null;
  opensAt: string;
  closesAt: string;
  maxAttempts: string;
  accessCode: string;
  removeCode: boolean;
  hasAccessCode: boolean;
  paymentRequired: boolean;
  price: string;
  currency: string;
};

function blankDraft(): LinkDraft {
  return {
    linkId: null,
    opensAt: '',
    closesAt: '',
    maxAttempts: '',
    accessCode: '',
    removeCode: false,
    hasAccessCode: false,
    paymentRequired: false,
    price: '',
    currency: 'NGN',
  };
}

function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function draftFromLink(link: QuizLink): LinkDraft {
  return {
    linkId: link.id,
    opensAt: toLocalInput(link.opensAt),
    closesAt: toLocalInput(link.closesAt),
    maxAttempts: link.maxAttempts === null ? '' : String(link.maxAttempts),
    accessCode: '',
    removeCode: false,
    hasAccessCode: link.hasAccessCode,
    paymentRequired: link.paymentRequired,
    price: link.priceMinor === null ? '' : String(link.priceMinor / 100),
    currency: link.currency ?? 'NGN',
  };
}

/** Creates, edits and revokes stand-alone quiz links (SN-QZ-001 Phase 2 s5-s6). */
export function QuizLinkManager({ quizId, links }: { quizId: string; links: QuizLink[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<LinkDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(url: string, method: string, body: unknown): Promise<boolean> {
    setError(null);
    setMessage(null);
    const response = await fetch(url, {
      method,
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
      return false;
    }
    return true;
  }

  async function save(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (!draft) return;
    setBusy(true);
    const body = {
      linkId: draft.linkId,
      opensAt: draft.opensAt ? new Date(draft.opensAt).toISOString() : null,
      closesAt: draft.closesAt ? new Date(draft.closesAt).toISOString() : null,
      maxAttempts: draft.maxAttempts.trim() === '' ? null : Number(draft.maxAttempts),
      accessCode: draft.removeCode
        ? ''
        : draft.accessCode.trim() === ''
          ? undefined
          : draft.accessCode.trim(),
      paymentRequired: draft.paymentRequired,
      priceMinor: draft.paymentRequired ? Math.round(Number(draft.price) * 100) : null,
      currency: draft.paymentRequired ? draft.currency : null,
    };
    const ok = await send(`/api/v1/quizzes/${quizId}/links`, 'POST', body);
    setBusy(false);
    if (ok) {
      setDraft(null);
      setMessage(draft.linkId ? 'Link updated.' : 'Link created.');
      router.refresh();
    }
  }

  async function revoke(linkId: string): Promise<void> {
    setBusy(true);
    const ok = await send(`/api/v1/quizzes/${quizId}/links/${linkId}`, 'DELETE', {});
    setBusy(false);
    if (ok) {
      setMessage('Link revoked.');
      router.refresh();
    }
  }

  function update(patch: Partial<LinkDraft>): void {
    setDraft((current) => (current ? { ...current, ...patch } : current));
  }

  return (
    <section className={CARD}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-ink-primary">Share links</h2>
        <button type="button" onClick={() => setDraft(blankDraft())} className={GHOST} disabled={busy}>
          + New link
        </button>
      </div>
      <p className="mt-2 text-sm text-ink-secondary">
        Each link opens this quiz for signed-in learners. You can set a time window, an attempt limit,
        an access code and a payment per link.
      </p>

      {message && (
        <p className="mt-3 rounded-xl border border-[#34D399]/30 bg-[#34D399]/10 px-4 py-2 text-sm text-[#6EE7B7]">
          {message}
        </p>
      )}
      {error && (
        <p className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm text-red-200">
          {error}
        </p>
      )}

      {draft && (
        <form onSubmit={save} className="mt-4 rounded-xl border border-white/10 bg-surface-base/60 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            {draft.linkId ? 'Edit link' : 'New link'}
          </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <label>
              <span className={LABEL}>Opens at (optional)</span>
              <input
                type="datetime-local"
                value={draft.opensAt}
                onChange={(event) => update({ opensAt: event.target.value })}
                className={FIELD}
              />
            </label>
            <label>
              <span className={LABEL}>Closes at (optional)</span>
              <input
                type="datetime-local"
                value={draft.closesAt}
                onChange={(event) => update({ closesAt: event.target.value })}
                className={FIELD}
              />
            </label>
            <label>
              <span className={LABEL}>Max attempts for this link (optional)</span>
              <input
                type="number"
                min={1}
                max={1000}
                value={draft.maxAttempts}
                onChange={(event) => update({ maxAttempts: event.target.value })}
                placeholder="Unlimited"
                className={FIELD}
              />
            </label>
            <label>
              <span className={LABEL}>
                Access code (4–32 characters{draft.hasAccessCode ? '; leave empty to keep' : ''})
              </span>
              <input
                value={draft.accessCode}
                onChange={(event) => update({ accessCode: event.target.value, removeCode: false })}
                placeholder={draft.hasAccessCode ? 'Keep current code' : 'No code'}
                className={FIELD}
              />
            </label>
            {draft.hasAccessCode && (
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={draft.removeCode}
                  onChange={(event) => update({ removeCode: event.target.checked })}
                />
                <span className="text-sm text-ink-secondary">Remove the access code</span>
              </label>
            )}
            <label className="flex items-center gap-2 sm:col-span-2">
              <input
                type="checkbox"
                checked={draft.paymentRequired}
                onChange={(event) => update({ paymentRequired: event.target.checked })}
              />
              <span className="text-sm text-ink-secondary">Require payment before starting</span>
            </label>
            {draft.paymentRequired && (
              <>
                <label>
                  <span className={LABEL}>Price</span>
                  <input
                    type="number"
                    min={1}
                    step="0.01"
                    value={draft.price}
                    onChange={(event) => update({ price: event.target.value })}
                    required
                    className={FIELD}
                  />
                </label>
                <label>
                  <span className={LABEL}>Currency</span>
                  <select
                    value={draft.currency}
                    onChange={(event) => update({ currency: event.target.value })}
                    className={FIELD}
                  >
                    <option value="NGN">NGN</option>
                    <option value="USD">USD</option>
                    <option value="GBP">GBP</option>
                  </select>
                </label>
              </>
            )}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className={BTN}>
              {draft.linkId ? 'Save link' : 'Create link'}
            </button>
            <button type="button" onClick={() => setDraft(null)} className={GHOST}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {links.length === 0 && !draft && (
        <p className="mt-4 text-sm text-ink-secondary">No links yet. Create one to share this quiz.</p>
      )}

      <ul className="mt-4 space-y-3">
        {links.map((link) => (
          <li key={link.id} className="rounded-xl border border-white/10 bg-surface-base/40 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="break-all font-mono text-xs text-ink-primary">/quiz/{link.token}</p>
                <p className="mt-1 text-xs text-ink-muted">
                  {link.opensAt ? `Opens ${new Date(link.opensAt).toLocaleString()}` : 'No opening time'} ·{' '}
                  {link.closesAt ? `Closes ${new Date(link.closesAt).toLocaleString()}` : 'No closing time'}
                  {link.maxAttempts !== null ? ` · ${link.maxAttempts} attempts` : ''}
                  {link.hasAccessCode ? ' · access code' : ''}
                  {link.paymentRequired && link.priceMinor !== null
                    ? ` · pay ${link.currency} ${(link.priceMinor / 100).toLocaleString()}`
                    : ''}
                  {link.revokedAt ? ' · revoked' : ''} · {link.attemptCount} attempts
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setDraft(draftFromLink(link))}
                  className={GHOST}
                  disabled={busy || Boolean(link.revokedAt)}
                >
                  Edit
                </button>
                {!link.revokedAt && (
                  <button
                    type="button"
                    onClick={() => void revoke(link.id)}
                    className={GHOST}
                    disabled={busy}
                  >
                    Revoke
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
