'use client';

/**
 * Shown when a catalogue read fails, as distinct from a catalogue that is genuinely empty
 * (SN-UIS-001 s3.2). A failed read must never render as "No courses found": that hides a broken
 * deployment behind an empty state, which is exactly how a missing DATABASE_URL went unnoticed.
 *
 * This is rendered by a route-level `error.tsx`, so the response carries a server error status
 * while the visitor still sees what happened. The message is deliberately generic — diagnostics
 * stay in the server log (SN-SEC-API-06).
 */
export function ReadError({
  title,
  detail = 'This is a problem on our side, not an empty catalogue. Nothing has been lost.',
  onRetry,
}: {
  title: string;
  detail?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="mt-8 rounded-card border border-surface-line bg-surface-raised p-10 text-center"
    >
      <p className="text-lg font-semibold">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">{detail}</p>
      <button
        type="button"
        className="btn-ghost mt-5"
        onClick={onRetry ?? (() => window.location.reload())}
      >
        Try again
      </button>
    </div>
  );
}
