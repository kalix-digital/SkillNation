import type { ReactNode } from 'react';

/** Shared small form pieces for the on-device Free Tools components (SN-FS-TOOLS-001 F02/F06). */
export const toolInputClass =
  'mt-1 w-full rounded-xl border border-surface-line bg-surface-overlay px-3 py-2 text-sm text-ink-primary placeholder:text-ink-muted focus:border-violet-accent';

export function ToolField({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-xs font-bold uppercase tracking-wide text-ink-secondary">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-muted">{hint}</span>}
    </label>
  );
}

export function ToolError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-xl border border-red-400/40 bg-red-500/10 px-3 py-2 text-sm text-red-300"
    >
      {message}
    </p>
  );
}

export function ResultRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/5 py-1.5 last:border-0">
      <span className="text-ink-secondary">{label}</span>
      <span className="text-right font-semibold text-ink-primary">{value}</span>
    </div>
  );
}

export function FormActions({
  onReset,
  submitLabel = 'Calculate',
}: {
  onReset: () => void;
  submitLabel?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="submit" className="btn-primary !px-5 !py-2.5 text-sm">
        {submitLabel}
      </button>
      <button type="button" onClick={onReset} className="btn-ghost !px-4 !py-2 text-sm">
        Reset
      </button>
    </div>
  );
}

export function parseNumber(raw: string): number {
  const value = raw.trim();
  if (!value) return NaN;
  return Number(value);
}
