'use client';

import { useState } from 'react';

/** Toggle following a published group (SN-API-195, SN-FS-COM-001 §4.4). */
export function FollowButton({
  slug,
  following,
  count,
}: {
  slug: string;
  following: boolean;
  count: number;
}) {
  const [isFollowing, setIsFollowing] = useState(following);
  const [followers, setFollowers] = useState(count);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function toggle() {
    if (pending) return;
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/v1/community/groups/${encodeURIComponent(slug)}/follow`, {
        method: 'POST',
      });
      const body = (await response.json().catch(() => null)) as {
        data?: { following?: boolean; count?: number };
        error?: { message?: string };
      } | null;
      if (!response.ok) {
        setMessage(body?.error?.message ?? 'The follow change was not saved. Please try again.');
        setPending(false);
        return;
      }
      setIsFollowing(body?.data?.following === true);
      setFollowers(typeof body?.data?.count === 'number' ? body.data.count : followers);
      setMessage(body?.data?.following ? 'You now follow this group.' : 'You no longer follow this group.');
    } catch {
      setMessage('The follow change was not saved. Check your connection and try again.');
    }
    setPending(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => void toggle()}
        disabled={pending}
        aria-pressed={isFollowing}
        className={`rounded-full border px-4 py-1.5 text-sm font-semibold disabled:opacity-60 ${
          isFollowing
            ? 'border-violet-accent bg-violet-accent/15 text-ink-primary'
            : 'border-line-strong text-ink-primary hover:border-ember-from'
        }`}
      >
        {isFollowing ? 'Following' : 'Follow group'}
      </button>
      <span className="text-xs text-ink-secondary">
        {followers} {followers === 1 ? 'member' : 'members'}
      </span>
      {message && (
        <span role="status" className="text-xs text-ink-secondary">
          {message}
        </span>
      )}
    </div>
  );
}
