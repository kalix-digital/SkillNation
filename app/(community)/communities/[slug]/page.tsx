import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FollowButton } from '@/components/community/follow-button';
import { GuidelinesAccept } from '@/components/community/guidelines-accept';
import { HelpfulButton } from '@/components/community/helpful-button';
import { PostComposer } from '@/components/community/post-composer';
import { ReportDialog } from '@/components/community/report-dialog';
import { getPageActor } from '@/lib/auth/page-actor';
import { communityEnabled } from '@/lib/settings';
import { formatInstant } from '@/lib/time/format';
import { pageTimeZone } from '@/lib/time/server';
import { getCommunityGroup, getCommunityViewerState } from '@/modules/community';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Community group' };

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function isAdult(dateOfBirth: string | null): boolean {
  if (!dateOfBirth) return false;
  const birth = new Date(`${dateOfBirth}T00:00:00Z`);
  if (Number.isNaN(birth.getTime())) return false;
  const now = new Date();
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  const beforeBirthday =
    now.getUTCMonth() < birth.getUTCMonth() ||
    (now.getUTCMonth() === birth.getUTCMonth() && now.getUTCDate() < birth.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age >= 18;
}

function excerpt(text: string): string {
  return text.length > 320 ? `${text.slice(0, 320)}…` : text;
}

/**
 * `/communities/[slug]` (SN-UIS-001 §3.12, SN-FS-COM-001 §3, §4). Group purpose and rules, Follow
 * toggle, one page of posts newest first, composer for eligible 18+ members and a report control
 * on each post. Under-18 accounts read only.
 */
export default async function CommunityGroupPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  if (!(await communityEnabled())) notFound();
  const { slug } = await params;
  const query = await searchParams;
  const cursor = typeof query.cursor === 'string' ? query.cursor : null;

  const result = await getCommunityGroup(slug, { cursor, limit: 20 });
  if (!result.ok) {
    if (result.code === 'not_found') notFound();
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <p role="alert" className="rounded-lg border border-ember-from/60 bg-surface-raised px-3 py-2 text-sm">
          {result.message || 'This group could not be read right now.'}
        </p>
      </div>
    );
  }

  const { group, posts, nextCursor, hasMore } = result.value;
  const actor = await getPageActor();
  const timeZone = await pageTimeZone();
  const viewerResult = actor ? await getCommunityViewerState(actor.id, group.id, null) : null;
  const viewer = viewerResult && viewerResult.ok ? viewerResult.value : null;
  const adult = actor ? isAdult(actor.dateOfBirth) : false;
  const canWrite = Boolean(actor && actor.emailVerified && adult && viewer?.acceptedGuidelines);
  const signedIn = Boolean(actor && actor.emailVerified);
  const guidelinesVersion = group.currentGuidelinesVersion ?? viewer?.currentGuidelinesVersion ?? null;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <p className="text-xs text-ink-secondary">
        <Link href="/communities" className="underline">
          Community
        </Link>{' '}
        / {group.categoryName}
      </p>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink-primary">{group.title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{group.description}</p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {signedIn && adult && viewer?.authenticated ? (
          <FollowButton slug={group.slug} following={viewer.following} count={group.memberCount} />
        ) : (
          <span className="text-xs text-ink-secondary">
            {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}
          </span>
        )}
        <span className="text-xs text-ink-secondary">
          {group.postCount} {group.postCount === 1 ? 'post' : 'posts'}
        </span>
        <Link href="/community-guidelines" className="text-xs underline text-ink-secondary">
          Community Guidelines
        </Link>
      </div>

      <section className="mt-5 rounded-xl border border-surface-line/60 bg-surface-raised p-4 text-sm">
        <h2 className="text-sm font-bold text-ink-primary">Purpose</h2>
        <p className="mt-1 whitespace-pre-line text-ink-secondary">{group.purpose}</p>
        {group.rules && (
          <>
            <h2 className="mt-3 text-sm font-bold text-ink-primary">Group rules</h2>
            <p className="mt-1 whitespace-pre-line text-ink-secondary">{group.rules}</p>
          </>
        )}
      </section>

      <section className="mt-6" aria-label="Posting">
        {!actor ? (
          <p className="rounded-xl border border-surface-line/60 bg-surface-raised p-4 text-sm text-ink-secondary">
            <Link href={`/login?next=/communities/${encodeURIComponent(group.slug)}`} className="underline">
              Sign in
            </Link>{' '}
            to post, comment, mark Helpful or follow this group. Anyone can read.
          </p>
        ) : !actor.emailVerified ? (
          <p className="rounded-xl border border-surface-line/60 bg-surface-raised p-4 text-sm text-ink-secondary">
            Verify your email before you take part in Community.
          </p>
        ) : !adult ? (
          <p className="rounded-xl border border-surface-line/60 bg-surface-raised p-4 text-sm text-ink-secondary">
            Posting is for adults (18+) for now. You can still read and report content.
          </p>
        ) : canWrite ? (
          <PostComposer slug={group.slug} />
        ) : guidelinesVersion ? (
          <GuidelinesAccept version={guidelinesVersion} />
        ) : (
          <p className="rounded-xl border border-surface-line/60 bg-surface-raised p-4 text-sm text-ink-secondary">
            The Community Guidelines are not published yet, so posting is paused.
          </p>
        )}
      </section>

      <section className="mt-8" aria-label="Posts">
        <h2 className="text-base font-bold text-ink-primary">Posts</h2>
        {posts.length === 0 ? (
          <p className="mt-3 rounded-xl border border-surface-line/60 bg-surface-raised p-4 text-sm text-ink-secondary">
            No posts yet. Be the first to start a discussion.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {posts.map((post) => {
              const href = `/communities/${encodeURIComponent(group.slug)}/posts/${post.id}`;
              const heading = post.title || (post.body.split('\n')[0] ?? post.body).slice(0, 80);
              const isAuthor = actor?.id === post.authorId;
              return (
                <li key={post.id} className="rounded-xl border border-surface-line/60 bg-surface-raised p-4">
                  <h3 className="text-base font-bold text-ink-primary">
                    <Link href={href} className="hover:underline">
                      {heading}
                    </Link>
                  </h3>
                  <p className="mt-1 whitespace-pre-line text-sm text-ink-secondary">{excerpt(post.body)}</p>
                  <p className="mt-2 text-xs text-ink-secondary">
                    {post.authorName}
                    {post.isModerator && (
                      <span className="ml-1 rounded-full border border-violet-accent/50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-accent">
                        Moderator
                      </span>
                    )}{' '}
                    · {formatInstant(post.createdAt, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }, 'en-GB', timeZone)}
                    {post.edited && ' · edited'}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <HelpfulButton
                      postId={post.id}
                      active={false}
                      count={post.helpfulCount}
                      disabled={!canWrite || isAuthor}
                      disabledReason={isAuthor ? 'You cannot mark your own post Helpful.' : undefined}
                    />
                    <Link href={href} className="text-xs text-ink-secondary underline">
                      {post.commentCount} {post.commentCount === 1 ? 'comment' : 'comments'}
                    </Link>
                    {signedIn && (
                      <ReportDialog targetType="post" targetId={post.id} />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {hasMore && nextCursor && (
          <p className="mt-4">
            <Link
              href={`/communities/${encodeURIComponent(group.slug)}?cursor=${encodeURIComponent(nextCursor)}`}
              className="rounded-full border border-line-strong px-4 py-1.5 text-xs font-semibold hover:border-ember-from"
            >
              Older posts
            </Link>
          </p>
        )}
      </section>
    </div>
  );
}
