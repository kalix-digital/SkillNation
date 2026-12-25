'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

/**
 * Edit an own post inside the 30-minute window and soft delete it at any time (SN-API-190/191,
 * SN-FS-COM-001 §4.1). The database enforces the window and ownership.
 */
export function PostOwnerActions({
  postId,
  slug,
  canEdit,
  title,
  body,
}: {
  postId: string;
  slug: string;
  canEdit: boolean;
  title: string | null;
  body: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(title ?? '');
  const [draftBody, setDraftBody] = useState(body);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/v1/community/posts/${encodeURIComponent(postId)}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: draftTitle.trim() || undefined, body: draftBody.trim() }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!response.ok) {
        setError(payload?.error?.message ?? 'The edit was not saved. Please try again.');
        setPending(false);
        return;
      }
      setEditing(false);
      setPending(false);
      router.refresh();
    } catch {
      setError('The edit was not saved. Check your connection and try again.');
      setPending(false);
    }
  }

  async function remove() {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/v1/community/posts/${encodeURIComponent(postId)}`, {
        method: 'DELETE',
      });
      const payload = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!response.ok) {
        setError(payload?.error?.message ?? 'The post was not deleted. Please try again.');
        setPending(false);
        return;
      }
      router.push(`/communities/${encodeURIComponent(slug)}`);
      router.refresh();
    } catch {
      setError('The post was not deleted. Check your connection and try again.');
      setPending(false);
    }
  }

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-3">
        {canEdit && !editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="text-xs font-semibold text-ink-secondary underline hover:text-ink-primary"
          >
            Edit
          </button>
        )}
        <button
          type="button"
          onClick={() => void remove()}
          disabled={pending}
          className="text-xs font-semibold text-ink-secondary underline hover:text-ink-primary disabled:opacity-60"
        >
          Delete
        </button>
        {error && (
          <span role="alert" className="text-sm text-ember-from">
            {error}
          </span>
        )}
      </div>
      {editing && (
        <form onSubmit={save} className="mt-3 rounded-xl border border-surface-line/60 bg-surface-raised p-4">
          <label className="block text-xs font-semibold text-ink-primary" htmlFor={`edit-title-${postId}`}>
            Title (optional)
          </label>
          <input
            id={`edit-title-${postId}`}
            type="text"
            value={draftTitle}
            onChange={(event) => setDraftTitle(event.target.value)}
            maxLength={120}
            className="mt-1 w-full rounded border border-line-strong bg-surface-base px-2 py-1.5 text-sm"
          />
          <label className="mt-2 block text-xs font-semibold text-ink-primary" htmlFor={`edit-body-${postId}`}>
            Post
          </label>
          <textarea
            id={`edit-body-${postId}`}
            value={draftBody}
            onChange={(event) => setDraftBody(event.target.value)}
            rows={5}
            maxLength={5000}
            required
            className="mt-1 w-full rounded border border-line-strong bg-surface-base px-2 py-1.5 text-sm"
          />
          <div className="mt-2 flex gap-2">
            <button
              type="submit"
              disabled={pending}
              className="rounded-full border border-line-strong px-3 py-1.5 text-xs font-semibold hover:border-ember-from disabled:opacity-60"
            >
              {pending ? 'Saving…' : 'Save changes'}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-full border border-line-strong px-3 py-1.5 text-xs font-semibold"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
