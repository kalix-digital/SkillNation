'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ResendVerification } from '@/components/auth/resend-verification';

/**
 * SN-UIS-001 s3.3 CTA behaviour: free → enrol, entitled → continue learning. The button never
 * decides access itself; the server answers 403/409 and the message is shown as-is.
 */
export function EnrolButton({
  slug,
  nextLessonHref,
  enrolled,
  eligible,
  email,
}: {
  slug: string;
  nextLessonHref: string | null;
  enrolled: boolean;
  eligible: boolean;
  email: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);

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
    setNeedsVerification(false);
    try {
      const response = await fetch(`/api/v1/courses/${encodeURIComponent(slug)}/enrol`, {
        method: 'POST',
      });
      const body = (await response.json().catch(() => ({}))) as {
        error?: { code?: string; message?: string };
        courseId?: string;
      };

      if (!response.ok) {
        if (body.error?.code === 'email_verification_required') {
          setNeedsVerification(true);
          setError(body.error.message ?? 'Verify your email address before enrolling.');
          return;
        }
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
      {needsVerification && email && (
        <div className="mt-3 rounded-card border border-ember-from/40 bg-surface-raised px-4 py-3">
          <ResendVerification email={email} />
        </div>
      )}
    </div>
  );
}
