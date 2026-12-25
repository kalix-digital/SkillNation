'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

/** Add a comment or a one-level reply on a post (SN-API-192, SN-FS-COM-001 §4.2). */
export function CommentForm({
  postId,
  parentId,
  label = 'Add a comment',
  compact = false,
}: {
  postId: string;
  parentId?: string;
  label?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [body, setBody] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fieldId = `comment-${parentId ?? postId}`;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/v1/community/posts/${encodeURIComponent(postId)}/comments`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ body: body.trim(), parentId: parentId || undefined }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!response.ok) {
        setError(payload?.error?.message ?? 'The comment was not saved. Please try again.');
        setPending(false);
        return;
      }
      setBody('');
      setNotice('Your comment is published.');
      setPending(false);
      router.refresh();
    } catch {
      setError('The comment was not saved. Check your connection and try again.');
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className={compact ? 'mt-2' : 'mt-4 rounded-xl border border-surface-line/60 bg-surface-raised p-4'}>
      <label className="block text-xs font-semibold text-ink-primary" htmlFor={fieldId}>
        {label}
      </label>
      <textarea
        id={fieldId}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        rows={compact ? 2 : 3}
        maxLength={2000}
        required
        className="mt-1 w-full rounded border border-line-strong bg-surface-base px-2 py-1.5 text-sm"
      />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-full border border-line-strong px-3 py-1.5 text-xs font-semibold hover:border-ember-from disabled:opacity-60"
        >
          {pending ? 'Saving…' : compact ? 'Post reply' : 'Post comment'}
        </button>
        {error && (
          <span role="alert" className="text-sm text-ember-from">
            {error}
          </span>
        )}
        {notice && (
          <span role="status" className="text-sm text-ink-secondary">
            {notice}
          </span>
        )}
      </div>
    </form>
  );
}
