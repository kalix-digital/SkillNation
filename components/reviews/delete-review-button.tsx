'use client';

import { deleteReviewAction } from '@/app/(learner)/my-reviews/actions';

/** Delete control on My Reviews. It asks once before the review is removed. */
export function DeleteReviewButton({ reviewId, courseTitle }: { reviewId: string; courseTitle: string }) {
  return (
    <form
      action={deleteReviewAction}
      onSubmit={(event) => {
        if (!window.confirm(`Delete your review for "${courseTitle}"?`)) event.preventDefault();
      }}
    >
      <input type="hidden" name="reviewId" value={reviewId} />
      <button
        type="submit"
        className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/50 px-3 py-2 text-[11px] font-semibold text-red-300 transition-colors hover:bg-red-500/10"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 7h14M10 7V5h4v2m-7 0 .7 12h8.6L17 7M10 11v5m4-5v5" />
        </svg>
        Delete
      </button>
    </form>
  );
}
