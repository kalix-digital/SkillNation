'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

/** Reply toggle and soft delete for a comment or one-level reply (SN-API-192/193). */
export function CommentControls({
  postId,
  commentId,
  isAuthor,
  canWrite,
}: {
  postId: string;
  commentId: string;
  isAuthor: boolean;
  canWrite: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [replyOpen, setReplyOpen] = useState(false);
  const [body, setBody] = useState('');

  async function remove() {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/v1/community/comments/${encodeURIComponent(commentId)}`, {
        method: 'DELETE',
      });
      const payload = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!response.ok) {
        setError(payload?.error?.message ?? 'The comment was not deleted. Please try again.');
        setPending(false);
        return;
      }
      setPending(false);
      router.refresh();
    } catch {
      setError('The comment was not deleted. Check your connection and try again.');
      setPending(false);
    }
  }

  async function reply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/v1/community/posts/${encodeURIComponent(postId)}/comments`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ body: body.trim(), parentId: commentId }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!response.ok) {
        setError(payload?.error?.message ?? 'The reply was not saved. Please try again.');
        setPending(false);
        return;
      }
      setBody('');
      setReplyOpen(false);
      setPending(false);
      router.refresh();
    } catch {
      setError('The reply was not saved. Check your connection and try again.');
      setPending(false);
    }
  }

  if (!canWrite && !isAuthor) return null;

  return (
    <div className="mt-1">
      <div className="flex flex-wrap items-center gap-3">
        {canWrite && (
          <button
            type="button"
            onClick={() => setReplyOpen((value) => !value)}
            aria-expanded={replyOpen}
            className="text-xs font-semibold text-ink-secondary underline hover:text-ink-primary"
          >
            {replyOpen ? 'Close reply' : 'Reply'}
          </button>
        )}
        {isAuthor && (
          <button
            type="button"
            onClick={() => void remove()}
            disabled={pending}
            className="text-xs font-semibold text-ink-secondary underline hover:text-ink-primary disabled:opacity-60"
          >
            Delete
          </button>
        )}
        {error && (
          <span role="alert" className="text-sm text-ember-from">
            {error}
          </span>
        )}
      </div>
      {replyOpen && (
        <form onSubmit={reply} className="mt-2">
          <label className="sr-only" htmlFor={`reply-${commentId}`}>
            Reply to this comment
          </label>
          <textarea
            id={`reply-${commentId}`}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows={2}
            maxLength={2000}
            required
            className="w-full rounded border border-line-strong bg-surface-base px-2 py-1.5 text-sm"
          />
          <button
            type="submit"
            disabled={pending}
            className="mt-1 rounded-full border border-line-strong px-3 py-1 text-xs font-semibold hover:border-ember-from disabled:opacity-60"
          >
            {pending ? 'Saving…' : 'Post reply'}
          </button>
        </form>
      )}
    </div>
  );
}
