'use client';

import { ReadError } from '@/components/catalogue/read-error';

/** Catalogue boundary: a failed course read is an error, never an empty catalogue. */
export default function CoursesError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">All courses</h1>
      <ReadError
        title="We couldn't load the courses"
        detail="This is a problem on our side — the catalogue is not empty, it failed to load. Nothing has been lost."
        onRetry={reset}
      />
    </main>
  );
}
