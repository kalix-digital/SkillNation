'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

/**
 * SN-UIS-001 s3.3 CTA behaviour: free → enrol, entitled → continue learning. The button never
 * decides access itself; the server answers 403/409 and the message is shown as-is.
 */
export function EnrolButton({
  slug,
  nextLessonHref,
  enrolled,
  eligible,
}: {
  slug: string;
  nextLessonHref: string | null;
  enrolled: boolean;
  eligible: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (enrolled && nextLessonHref) {
    return (
      <a className="btn-primary mt-5 w-full" href={nextLessonHref}>
        Continue learning
      </a>
    );
  }

  if (!eligible) {
    return (
      <a className="btn-primary mt-5 w-full" href="/login">
        Sign in to enrol
      </a>
    );
  }

  async function enrol() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/v1/courses/${encodeURIComponent(slug)}/enrol`, {
        method: 'POST',
      });
      const body = (await response.json().catch(() => ({}))) as {
        error?: { message?: string };
        courseId?: string;
      };

      if (!response.ok) {
        setError(body.error?.message ?? 'We could not enrol you. Please try again.');
        return;
      }

      router.push(`/learn/${body.courseId}/${firstLessonId ?? ''}`);
      router.refresh();
    } catch {
      setError('We could not enrol you. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  const firstLessonId = nextLessonHref?.split('/').at(-1) ?? '';

  return (
    <div className="mt-5">
      <button type="button" className="btn-primary w-full" onClick={enrol} disabled={busy}>
        {busy ? 'Enrolling…' : 'Enrol for free'}
      </button>
      {error && (
        <p role="alert" className="mt-3 text-sm text-ink-secondary">
          {error}
        </p>
      )}
    </div>
  );
}
