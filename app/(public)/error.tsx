'use client';

import { ReadError } from '@/components/catalogue/read-error';

/**
 * Route-level boundary for the public pages. A failed catalogue read thrown by the page renders
 * here, which makes the response a server error instead of a 200 that no monitor would catch.
 */
export default function PublicError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <ReadError
        title="We couldn't load this page"
        detail="This is a problem on our side, not missing content. Nothing has been lost."
        onRetry={reset}
      />
    </main>
  );
}
