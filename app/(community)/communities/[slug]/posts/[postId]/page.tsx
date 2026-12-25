import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CommentControls } from '@/components/community/comment-actions';
import { CommentForm } from '@/components/community/comment-form';
import { GuidelinesAccept } from '@/components/community/guidelines-accept';
import { HelpfulButton } from '@/components/community/helpful-button';
import { PostOwnerActions } from '@/components/community/post-owner-actions';
import { ReportDialog } from '@/components/community/report-dialog';
import { getPageActor } from '@/lib/auth/page-actor';
import { communityEnabled } from '@/lib/settings';
import { formatInstant } from '@/lib/time/format';
import { pageTimeZone } from '@/lib/time/server';
import { getCommunityPost, getCommunityViewerState, type CommunityComment } from '@/modules/community';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Community post' };

type Params = Promise<{ slug: string; postId: string }>;

const EDIT_WINDOW_MS = 30 * 60 * 1000;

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

/**
 * `/communities/[slug]/posts/[postId]` (SN-UIS-001 §3.12, SN-FS-COM-001 §4). Full post, edit
 * inside 30 minutes, soft delete, Helpful reaction, report dialog and comments with one-level
 * replies.
 */
export default async function CommunityPostPage({ params }: { params: Params }) {
  if (!(await communityEnabled())) notFound();
  const { slug, postId } = await params;
  const actor = await getPageActor();
  const result = await getCommunityPost(postId, actor?.id ?? null);
  if (!result.ok) {
    if (result.code === 'not_found') notFound();
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <p role="alert" className="rounded-lg border border-ember-from/60 bg-surface-raised px-3 py-2 text-sm">
          {result.message || 'This post could not be read right now.'}
        </p>
      </div>
    );
  }
  const post = result.value;
  if (post.groupSlug !== slug) notFound();

  const timeZone = await pageTimeZone();
  const viewerResult = actor ? await getCommunityViewerState(actor.id, post.groupId, post.id) : null;
  const viewer = viewerResult && viewerResult.ok ? viewerResult.value : null;
  const adult = actor ? isAdult(actor.dateOfBirth) : false;
  const canWrite = Boolean(actor && actor.emailVerified && adult && viewer?.acceptedGuidelines);
  const signedIn = Boolean(actor && actor.emailVerified);
  const isAuthor = actor?.id === post.authorId;
  const canEdit = isAuthor && Date.now() - Date.parse(post.createdAt) < EDIT_WINDOW_MS && !post.hidden;
  const guidelinesVersion = viewer?.currentGuidelinesVersion ?? null;

  const topLevel = post.comments.filter((comment) => comment.parentId === null);
  const replies = new Map<string, CommunityComment[]>();
  for (const comment of post.comments) {
    if (comment.parentId) {
      const list = replies.get(comment.parentId) ?? [];
      list.push(comment);
      replies.set(comment.parentId, list);
    }
  }

  const when = (iso: string) =>
    formatInstant(iso, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }, 'en-GB', timeZone);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <p className="text-xs text-ink-secondary">
        <Link href="/communities" className="underline">
          Community
        </Link>{' '}
        /{' '}
        <Link href={`/communities/${encodeURIComponent(post.groupSlug)}`} className="underline">
          {post.groupTitle}
        </Link>
      </p>

      {post.hidden && (
        <p role="status" className="mt-4 rounded-lg border border-amber-400/40 bg-surface-raised px-3 py-2 text-sm text-ink-secondary">
          Your post is hidden pending review. A moderator will review the reports. You can appeal through
          the <Link href="/contact?topic=community-appeal" className="underline">Contact page</Link>.
        </p>
      )}

      <article className="mt-4 rounded-xl border border-surface-line/60 bg-surface-raised p-5">
        {post.title && <h1 className="text-xl font-extrabold tracking-tight text-ink-primary">{post.title}</h1>}
        <p className="mt-2 text-xs text-ink-secondary">
          {post.authorName}
          {post.isModerator && (
            <span className="ml-1 rounded-full border border-violet-accent/50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-accent">
              Moderator
            </span>
          )}{' '}
          · {when(post.createdAt)}
          {post.edited && post.editedAt && ` · edited ${when(post.editedAt)}`}
        </p>
        <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-ink-primary">{post.body}</p>

        <div className="mt-4 flex flex-wrap items-center gap-4">
          <HelpfulButton
            postId={post.id}
            active={viewer?.reactedPost ?? false}
            count={post.helpfulCount}
            disabled={!canWrite || isAuthor}
            disabledReason={isAuthor ? 'You cannot mark your own post Helpful.' : undefined}
          />
          {signedIn && <ReportDialog targetType="post" targetId={post.id} />}
        </div>

        {isAuthor && (
          <PostOwnerActions
            postId={post.id}
            slug={post.groupSlug}
            canEdit={canEdit}
            title={post.title}
            body={post.body}
          />
        )}
        {isAuthor && !canEdit && !post.hidden && (
          <p className="mt-1 text-xs text-ink-secondary">
            The 30-minute edit window has closed. You can still delete the post.
          </p>
        )}
      </article>

      <section className="mt-8" aria-label="Comments">
        <h2 className="text-base font-bold text-ink-primary">
          Comments ({post.comments.length})
        </h2>

        {post.comments.length === 0 && (
          <p className="mt-2 text-sm text-ink-secondary">No comments yet.</p>
        )}

        <ul className="mt-3 space-y-4">
          {topLevel.map((comment) => (
            <li key={comment.id} className="rounded-xl border border-surface-line/60 bg-surface-raised p-4">
              <p className="text-xs text-ink-secondary">
                {comment.authorName}
                {comment.isModerator && (
                  <span className="ml-1 rounded-full border border-violet-accent/50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-accent">
                    Moderator
                  </span>
                )}{' '}
                · {when(comment.createdAt)}
              </p>
              <p className="mt-1 whitespace-pre-line text-sm text-ink-primary">{comment.body}</p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <HelpfulButton
                  commentId={comment.id}
                  active={viewer?.reactedCommentIds.includes(comment.id) ?? false}
                  count={comment.helpfulCount}
                  disabled={!canWrite || actor?.id === comment.authorId}
                />
                {signedIn && <ReportDialog targetType="comment" targetId={comment.id} />}
              </div>
              <CommentControls
                postId={post.id}
                commentId={comment.id}
                isAuthor={actor?.id === comment.authorId}
                canWrite={canWrite}
              />

              {(replies.get(comment.id) ?? []).length > 0 && (
                <ul className="mt-3 space-y-3 border-l border-surface-line/60 pl-4">
                  {(replies.get(comment.id) ?? []).map((reply) => (
                    <li key={reply.id}>
                      <p className="text-xs text-ink-secondary">
                        {reply.authorName}
                        {reply.isModerator && (
                          <span className="ml-1 rounded-full border border-violet-accent/50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-accent">
                            Moderator
                          </span>
                        )}{' '}
                        · {when(reply.createdAt)}
                      </p>
                      <p className="mt-1 whitespace-pre-line text-sm text-ink-primary">{reply.body}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-3">
                        <HelpfulButton
                          commentId={reply.id}
                          active={viewer?.reactedCommentIds.includes(reply.id) ?? false}
                          count={reply.helpfulCount}
                          disabled={!canWrite || actor?.id === reply.authorId}
                        />
                        {signedIn && <ReportDialog targetType="comment" targetId={reply.id} />}
                      </div>
                      <CommentControls
                        postId={post.id}
                        commentId={reply.id}
                        isAuthor={actor?.id === reply.authorId}
                        canWrite={canWrite}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>

        {!post.hidden && (
          <div className="mt-6">
            {!actor ? (
              <p className="rounded-xl border border-surface-line/60 bg-surface-raised p-4 text-sm text-ink-secondary">
                <Link
                  href={`/login?next=/communities/${encodeURIComponent(post.groupSlug)}/posts/${post.id}`}
                  className="underline"
                >
                  Sign in
                </Link>{' '}
                to comment. Anyone can read.
              </p>
            ) : !actor.emailVerified ? (
              <p className="rounded-xl border border-surface-line/60 bg-surface-raised p-4 text-sm text-ink-secondary">
                Verify your email before you comment.
              </p>
            ) : !adult ? (
              <p className="rounded-xl border border-surface-line/60 bg-surface-raised p-4 text-sm text-ink-secondary">
                Commenting is for adults (18+) for now. You can still read and report content.
              </p>
            ) : canWrite ? (
              <CommentForm postId={post.id} />
            ) : guidelinesVersion ? (
              <GuidelinesAccept version={guidelinesVersion} />
            ) : (
              <p className="rounded-xl border border-surface-line/60 bg-surface-raised p-4 text-sm text-ink-secondary">
                The Community Guidelines are not published yet, so commenting is paused.
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
