'use client';

import { useState } from 'react';
import { DialogLayer } from '@/components/shells/dialog-layer';
import { useDialogFocus } from '@/components/shells/use-dialog-focus';
import { OPPORTUNITY_REPORT_CATEGORIES } from '@/lib/opportunity/options';

/**
 * Report dialog for an opportunity listing (SN-API-204, SN-FS-OPP-001 §4.4). Any signed-in,
 * email-verified account may report. The category list and the optional detail (max 500
 * characters) follow the specification; one open report per account per listing.
 */
export function OpportunityReportDialog({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false);
  const panelRef = useDialogFocus(open);
  const [category, setCategory] = useState<string>('scam_fee_request');
  const [detail, setDetail] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/v1/opportunities/${encodeURIComponent(slug)}/report`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ category, detail: detail.trim() || undefined }),
      });
      const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!response.ok) {
        setError(body?.error?.message ?? 'The report was not sent. Please try again.');
        setPending(false);
        return;
      }
      setDone(true);
      setPending(false);
    } catch {
      setError('The report was not sent. Check your connection and try again.');
      setPending(false);
    }
  }

  function close() {
    setOpen(false);
    setError(null);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setDone(false);
          setOpen(true);
        }}
        className="text-xs font-semibold text-ink-secondary underline hover:text-ink-primary"
      >
        Report this listing
      </button>
      <DialogLayer>
        {open && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Report this listing">
            <button type="button" className="absolute inset-0 bg-black/60" aria-hidden="true" tabIndex={-1} onClick={close} />
            <div ref={panelRef} tabIndex={-1} className="relative w-full max-w-md rounded-2xl border border-surface-line bg-surface-raised p-5">
              <h2 className="text-base font-bold text-ink-primary">Report this listing</h2>
              {done ? (
                <>
                  <p role="status" className="mt-3 text-sm text-ink-secondary">
                    Thank you. Staff will review the report. Your name is not shown to anyone outside the staff team.
                  </p>
                  <button type="button" onClick={close} className="mt-4 rounded-full border border-line-strong px-4 py-1.5 text-xs font-semibold">
                    Close
                  </button>
                </>
              ) : (
                <form onSubmit={submit} className="mt-3 space-y-3">
                  <label className="block text-xs font-semibold text-ink-secondary">
                    Reason
                    <select
                      value={category}
                      onChange={(event) => setCategory(event.target.value)}
                      className="mt-1 w-full rounded border border-line-strong bg-surface-raised px-2 py-1.5 text-sm"
                    >
                      {OPPORTUNITY_REPORT_CATEGORIES.map((item) => (
                        <option key={item.value} value={item.value}>{item.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-ink-secondary">
                    Detail (optional, 500 characters at most)
                    <textarea
                      value={detail}
                      maxLength={500}
                      rows={3}
                      onChange={(event) => setDetail(event.target.value)}
                      className="mt-1 w-full rounded border border-line-strong bg-surface-raised px-2 py-1.5 text-sm"
                    />
                  </label>
                  {error && <p role="alert" className="text-sm text-ember-from">{error}</p>}
                  <div className="flex gap-2">
                    <button type="submit" disabled={pending} className="rounded-full border border-violet-accent bg-violet-accent/15 px-4 py-1.5 text-xs font-semibold text-ink-primary disabled:opacity-60">
                      {pending ? 'Sending…' : 'Send report'}
                    </button>
                    <button type="button" onClick={close} className="rounded-full border border-line-strong px-4 py-1.5 text-xs font-semibold">
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </DialogLayer>
    </>
  );
}
