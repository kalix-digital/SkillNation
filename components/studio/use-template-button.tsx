'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

/**
 * "Use template" control on `/studio/templates` (SN-FS-STU-001 §5, SN-API-171 with `templateId`).
 * Creating the project copies the template document into a new owned project; the template is
 * never changed by later edits.
 */
export function UseTemplateButton({ templateId, templateTitle }: { templateId: string; templateTitle: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function useTemplate() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/v1/studio/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: templateTitle.slice(0, 120), mode: 'create', templateId }),
      });
      const body = (await response.json().catch(() => null)) as
        | { data?: { id?: string }; error?: { message?: string } }
        | null;
      if (!response.ok || !body?.data?.id) {
        setError(body?.error?.message ?? 'The template could not be used right now.');
        return;
      }
      router.push(`/studio/${body.data.id}`);
    } catch {
      setError('The template could not be used right now.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={useTemplate}
        disabled={busy}
        className="rounded-full border border-line-strong px-3 py-1.5 text-xs font-semibold hover:border-ember-from disabled:opacity-60"
      >
        {busy ? 'Creating project…' : 'Use template'}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-xs text-ember-from">
          {error}
        </p>
      )}
    </div>
  );
}
