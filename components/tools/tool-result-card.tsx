'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Shared result card for Free Tools (SN-FS-TOOLS-001 F07, F15, SN-BR-419).
 *
 * Shows the result, an optional Copy button that copies `copyText` on the device, and the required
 * "planning estimate only" note for financial, academic or building estimates. Nothing is sent to
 * the server.
 */
export function ToolResultCard({
  children,
  copyText,
  planningNote = false,
  title = 'Result',
}: {
  children: ReactNode;
  copyText?: string;
  planningNote?: boolean;
  title?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  async function copy() {
    if (!copyText) return;
    try {
      await navigator.clipboard.writeText(copyText);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      aria-label={title}
      aria-live="polite"
      className="rounded-2xl border border-white/10 bg-surface-raised p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold tracking-tight text-ink-primary">{title}</h2>
        {copyText && (
          <button type="button" onClick={copy} className="btn-ghost !px-3 !py-1.5 text-xs">
            {copied ? 'Copied' : 'Copy result'}
          </button>
        )}
      </div>
      <div className="mt-3 text-sm text-ink-primary">{children}</div>
      {planningNote && (
        <p className="mt-4 rounded-xl border border-white/10 bg-surface-overlay/60 px-3 py-2 text-xs leading-relaxed text-ink-secondary">
          Planning estimate only. Check official figures or local professional advice before you rely
          on this result.
        </p>
      )}
    </section>
  );
}
