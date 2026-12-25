'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

/** Create a text-only post in a published group (SN-API-189, SN-FS-COM-001 §4.1). */
export function PostComposer({ slug }: { slug: string }) {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/v1/community/groups/${encodeURIComponent(slug)}/posts`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: title.trim() || undefined, body: body.trim() }),
      });
      const payload = (await response.json().catch(() => null)) as {
        data?: { id?: string };
        error?: { message?: string };
      } | null;
      if (!response.ok) {
        setError(payload?.error?.message ?? 'The post was not published. Please try again.');
        setPending(false);
        return;
      }
      setTitle('');
      setBody('');
      setNotice('Your post is published.');
      setPending(false);
      if (payload?.data?.id) {
        router.push(`/communities/${encodeURIComponent(slug)}/posts/${payload.data.id}`);
        return;
      }
      router.refresh();
    } catch {
      setError('The post was not published. Check your connection and try again.');
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-xl border border-surface-line/60 bg-surface-raised p-4">
      <h2 className="text-base font-bold text-ink-primary">Start a discussion</h2>
      <p className="mt-1 text-xs text-ink-secondary">
        Text only, 10 to 5000 characters. HTML is refused. The first line works as a heading when you leave the title empty.
      </p>
      <label className="mt-3 block text-xs font-semibold text-ink-primary" htmlFor="community-post-title">
        Title (optional)
      </label>
      <input
        id="community-post-title"
        type="text"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        maxLength={120}
        className="mt-1 w-full rounded border border-line-strong bg-surface-base px-2 py-1.5 text-sm"
      />
      <label className="mt-3 block text-xs font-semibold text-ink-primary" htmlFor="community-post-body">
        Your post
      </label>
      <textarea
        id="community-post-body"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        rows={5}
        maxLength={5000}
        required
        className="mt-1 w-full rounded border border-line-strong bg-surface-base px-2 py-1.5 text-sm"
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
        >
          {pending ? 'Publishing…' : 'Publish post'}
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
