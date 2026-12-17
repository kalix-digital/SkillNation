'use client';

/** Honest Library error state with retry (SN-FS-LIB-001 §7). */
export default function LibraryError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-16 text-center sm:px-8">
      <h1 className="text-2xl font-extrabold tracking-tight">The Library could not load</h1>
      <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
        This may be a short connection problem. Try again. If it still fails, use the contact page to
        tell the support team.
      </p>
      <button type="button" onClick={reset} className="btn-primary mt-5 !px-5 !py-2.5 text-sm">
        Try again
      </button>
    </main>
  );
}
