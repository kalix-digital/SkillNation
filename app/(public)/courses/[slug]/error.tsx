'use client';

import { ReadError } from '@/components/catalogue/read-error';

/** Course detail boundary: a failed read is not a missing course, so it must not read as 404. */
export default function CourseDetailError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <ReadError
        title="We couldn't load this course"
        detail="This is a problem on our side, not a missing course. Nothing has been lost."
        onRetry={reset}
      />
    </main>
  );
}
