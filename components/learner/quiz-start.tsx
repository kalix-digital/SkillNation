'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

/** Starts or resumes the course quiz and opens the attempt page (SN-QZ-001 Phase 1). */
export function QuizStart({
  courseId,
  inProgress,
  passed,
}: {
  courseId: string;
  inProgress: boolean;
  passed: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start(): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/v1/learn/${courseId}/quiz/attempts`, { method: 'POST' });
      const payload = (await response.json()) as {
        data?: { attemptId?: string };
        error?: { message?: string };
      };
      if (!response.ok || !payload.data?.attemptId) {
        setError(payload.error?.message ?? 'The quiz could not be started.');
        return;
      }
      router.push(`/learn/${courseId}/quiz/${payload.data.attemptId}`);
    } catch {
      setError('The quiz could not be started. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5">
      <button type="button" onClick={() => void start()} disabled={busy} className="btn-primary disabled:opacity-50">
        {busy ? 'Opening…' : inProgress ? 'Resume quiz' : passed ? 'Take quiz again' : 'Start quiz'}
      </button>
      {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
    </div>
  );
}
