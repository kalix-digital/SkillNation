'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export type VersionRow = {
  id: string;
  version: number;
  note: string | null;
  createdAt: string;
  documentHash: string;
};

/**
 * Version history with restore and project delete (SN-API-172, SN-API-173, SN-FS-STU-001 F04).
 * Restore writes a new version; older versions are never changed.
 */
export function VersionHistory({
  projectId,
  versions,
  currentVersionId,
}: {
  projectId: string;
  versions: VersionRow[];
  currentVersionId: string | null;
}) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function restore(versionId: string) {
    if (pendingId) return;
    setPendingId(versionId);
    setError(null);
    try {
      const response = await fetch(`/api/v1/studio/projects/${projectId}/versions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ versionId }),
      });
      const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!response.ok) {
        setError(body?.error?.message ?? 'The version could not be restored.');
        setPendingId(null);
        return;
      }
      router.refresh();
      setPendingId(null);
    } catch {
      setError('The version could not be restored. Check your connection and try again.');
      setPendingId(null);
    }
  }

  async function removeProject() {
    if (pendingId) return;
    if (!window.confirm('Delete this project? It is removed from your list right away.')) return;
    setPendingId('delete');
    setError(null);
    try {
      const response = await fetch(`/api/v1/studio/projects/${projectId}`, { method: 'DELETE' });
      const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!response.ok) {
        setError(body?.error?.message ?? 'The project could not be deleted.');
        setPendingId(null);
        return;
      }
      router.push('/studio');
    } catch {
      setError('The project could not be deleted. Check your connection and try again.');
      setPendingId(null);
    }
  }

  return (
    <div>
      {error ? (
        <p role="alert" className="mb-3 rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-100">
          {error}
        </p>
      ) : null}
      {versions.length === 0 ? (
        <p className="text-sm text-ink-secondary">No versions yet. A saved document becomes version 1.</p>
      ) : (
        <ol className="space-y-2">
          {versions.map((version) => (
            <li key={version.id} className="rounded-xl border border-white/10 bg-surface-raised/60 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-ink-primary">
                    Version {version.version}
                    {version.id === currentVersionId ? (
                      <span className="ml-2 rounded-full bg-violet-accent/20 px-2 py-0.5 text-[11px] font-semibold text-violet-accent">
                        Current
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(version.createdAt))}
                    {' · '}
                    {version.documentHash.slice(0, 12)}…
                  </p>
                  {version.note ? <p className="mt-1 text-xs text-ink-secondary">{version.note}</p> : null}
                </div>
                {version.id !== currentVersionId ? (
                  <button
                    type="button"
                    onClick={() => restore(version.id)}
                    disabled={pendingId !== null}
                    className="rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold text-ink-primary hover:bg-surface-overlay disabled:opacity-60"
                  >
                    {pendingId === version.id ? 'Restoring…' : 'Restore as new version'}
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      )}
      <button
        type="button"
        onClick={removeProject}
        disabled={pendingId !== null}
        className="mt-4 rounded-full border border-red-400/30 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-500/10 disabled:opacity-60"
      >
        {pendingId === 'delete' ? 'Deleting…' : 'Delete project'}
      </button>
    </div>
  );
}
