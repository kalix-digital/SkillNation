'use client';

import { useState } from 'react';
import { DialogLayer } from '@/components/shells/dialog-layer';
import { useDialogFocus } from '@/components/shells/use-dialog-focus';
import { COMMUNITY_REPORT_CATEGORIES } from '@/lib/community/options';

/**
 * Report dialog for a post or a comment (SN-API-196, SN-FS-COM-001 §6). Any signed-in,
 * email-verified account may report, including an under-18 account. The category list and the
 * optional detail (max 500 characters) follow the specification.
 */
export function ReportDialog({
  targetType,
  targetId,
}: {
  targetType: 'post' | 'comment';
  targetId: string;
}) {
  const [open, setOpen] = useState(false);
  const panelRef = useDialogFocus(open);
  const [category, setCategory] = useState<string>('spam');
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
      const response = await fetch('/api/v1/community/reports', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ targetType, targetId, category, detail: detail.trim() || undefined }),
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
        Report
      </button>
      <DialogLayer>
        {open && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Report this item">
            <button type="button" className="absolute inset-0 bg-black/60" aria-hidden="true" tabIndex={-1} onClick={close} />
            <div ref={panelRef} tabIndex={-1} className="relative w-full max-w-md rounded-2xl border border-surface-line bg-surface-raised p-5">
              <h2 className="text-base font-bold text-ink-primary">Report this {targetType}</h2>
              {done ? (
                <>
                  <p role="status" className="mt-3 text-sm text-ink-secondary">
                    Thank you. A moderator will review the report. Your name is not shown to the author.
                  </p>
                  <button
                    type="button"
                    onClick={close}
                    className="mt-4 rounded-full border border-line-strong px-4 py-1.5 text-sm font-semibold"
                  >
                    Close
                  </button>
                </>
              ) : (
                <form onSubmit={submit} className="mt-3 space-y-3">
                  <label className="block text-xs font-semibold text-ink-primary" htmlFor={`report-category-${targetId}`}>
                    Reason
                  </label>
                  <select
                    id={`report-category-${targetId}`}
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    className="w-full rounded border border-line-strong bg-surface-base px-2 py-1.5 text-sm"
                  >
                    {COMMUNITY_REPORT_CATEGORIES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  <label className="block text-xs font-semibold text-ink-primary" htmlFor={`report-detail-${targetId}`}>
                    Detail (optional)
                  </label>
                  <textarea
                    id={`report-detail-${targetId}`}
                    value={detail}
                    onChange={(event) => setDetail(event.target.value)}
                    rows={3}
                    maxLength={500}
                    className="w-full rounded border border-line-strong bg-surface-base px-2 py-1.5 text-sm"
                  />
                  {error && (
                    <p role="alert" className="text-sm text-ember-from">
                      {error}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={pending}
                      className="rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-4 py-1.5 text-sm font-bold text-white disabled:opacity-60"
                    >
                      {pending ? 'Sending…' : 'Send report'}
                    </button>
                    <button
                      type="button"
                      onClick={close}
                      className="rounded-full border border-line-strong px-4 py-1.5 text-sm font-semibold"
                    >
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
