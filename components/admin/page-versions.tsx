'use client';

import { useState, type ReactNode } from 'react';
import { recoverPageVersion } from '@/app/admin/actions';
import { DialogLayer } from '@/components/shells/dialog-layer';
import { useDialogFocus } from '@/components/shells/use-dialog-focus';
import type { PageSlug, PageVersion } from '@/modules/cms';

/**
 * The versions panel (SN-SPC-001 §5.7, D4). Every save, publish and revert appends a version, so
 * this list is the whole history of a legal page. Recovering one publishes it immediately, which is
 * why the dialog confirms first rather than letting a stray click change what the public reads.
 */
function formatInstant(iso: string | null): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

function Modal({
  open,
  onClose,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
}) {
  const panelRef = useDialogFocus(open);
  if (!open) return null;
  return (
    <DialogLayer>
      <div
        className="fixed inset-0 z-40 flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-label={label}
      >
        <button
          type="button"
          className="absolute inset-0 bg-black/60"
          aria-hidden="true"
          tabIndex={-1}
          onClick={onClose}
        />
        <div
          ref={panelRef}
          tabIndex={-1}
          className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-surface-raised p-6 shadow-2xl"
          onKeyDown={(event) => {
            if (event.key === 'Escape') onClose();
          }}
        >
          {children}
        </div>
      </div>
    </DialogLayer>
  );
}

export function PageVersions({ slug, versions }: { slug: PageSlug; versions: PageVersion[] }) {
  const [recovering, setRecovering] = useState<PageVersion | null>(null);

  return (
    <>
      <div
        role="region"
        aria-label="Page versions"
        tabIndex={0}
        className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Every saved version of this page, newest first</caption>
          <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Version</th>
              <th scope="col" className="px-4 py-3">Title</th>
              <th scope="col" className="px-4 py-3">Saved</th>
              <th scope="col" className="px-4 py-3">Published</th>
              <th scope="col" className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {versions.map((version) => (
              <tr key={version.id}>
                <td className="px-4 py-3">v{version.version}</td>
                <td className="px-4 py-3">{version.title}</td>
                <td className="px-4 py-3 text-xs text-ink-secondary">
                  {formatInstant(version.savedAt)}
                  <span className="block text-ink-muted">
                    {version.savedBy ? 'by a staff member' : 'seeded'}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-ink-secondary">
                  {formatInstant(version.publishedAt)}
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    className="btn-ghost !px-3 !py-1 text-xs"
                    onClick={() => setRecovering(version)}
                  >
                    Recover this version
                  </button>
                </td>
              </tr>
            ))}
            {versions.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-ink-secondary">
                  No versions yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={recovering !== null}
        onClose={() => setRecovering(null)}
        label="Recover this version"
      >
        {recovering && (
          <>
            <h2 className="text-xl font-extrabold tracking-tight">Recover version {recovering.version}?</h2>
            <p className="mt-2 text-sm text-ink-secondary">
              Its text becomes a new version and is published immediately, so the public page changes
              as soon as you confirm. The history keeps every version, including this one.
            </p>
            <form action={recoverPageVersion} className="mt-5 flex flex-wrap gap-3">
              <input type="hidden" name="slug" value={slug} />
              <input type="hidden" name="version" value={recovering.version} />
              <button type="submit" className="btn-primary">
                Recover and publish
              </button>
              <button type="button" className="btn-ghost" onClick={() => setRecovering(null)}>
                Cancel
              </button>
            </form>
          </>
        )}
      </Modal>
    </>
  );
}
