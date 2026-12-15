'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useFormStatus } from 'react-dom';
import { saveReviewAction } from '@/app/(learner)/my-reviews/actions';

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,#A855F7_0%,#6D28D9_100%)] px-6 py-2.5 text-xs font-bold text-white shadow-lg shadow-black/20 transition-opacity hover:opacity-90 disabled:opacity-60"
    >
      {pending ? 'Saving…' : label}
    </button>
  );
}

/**
 * Write / edit review form (P8-48, SN-MOD-016). Rating is 1–5 stars; the comment is optional and
 * capped at 2000 characters, which also matches the database check constraint.
 */
export function ReviewForm({
  courseId,
  initialRating,
  initialBody,
  submitLabel,
}: {
  courseId: string;
  initialRating: number;
  initialBody: string;
  submitLabel: string;
}) {
  const [rating, setRating] = useState(initialRating > 0 ? initialRating : 0);

  return (
    <form action={saveReviewAction} className="mt-5">
      <input type="hidden" name="courseId" value={courseId} />
      <input type="hidden" name="rating" value={rating === 0 ? '' : String(rating)} />

      <fieldset>
        <legend className="text-sm font-semibold text-ink-primary">Your rating</legend>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setRating(value)}
              aria-label={`${value} star${value === 1 ? '' : 's'}`}
              aria-pressed={rating >= value}
              className={`rounded-md p-0.5 transition-transform hover:scale-110 ${
                rating >= value ? 'text-[#FBBF24]' : 'text-white/25'
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-8 w-8" fill="currentColor" aria-hidden="true">
                <path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9 6.6 19.8l1.1-6.1L3.2 9.4l6.1-.8L12 3Z" />
              </svg>
            </button>
          ))}
          <span className="ml-2 text-sm text-ink-secondary">
            {rating > 0 ? `${rating}.0 out of 5` : 'Choose 1 to 5 stars'}
          </span>
        </div>
      </fieldset>

      <div className="mt-5">
        <label htmlFor="review-body" className="text-sm font-semibold text-ink-primary">
          Your review <span className="font-normal text-ink-muted">(optional)</span>
        </label>
        <textarea
          id="review-body"
          name="body"
          rows={6}
          maxLength={2000}
          defaultValue={initialBody}
          placeholder="What did you learn? What worked well for you?"
          className="mt-2 w-full rounded-xl border border-white/10 bg-surface px-4 py-3 text-sm text-ink-primary placeholder:text-ink-muted focus:border-violet-accent focus:outline-none"
        />
        <p className="mt-1 text-[11px] text-ink-muted">Up to 2000 characters.</p>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <SubmitButton label={submitLabel} />
        <Link
          href="/my-reviews"
          className="rounded-full border border-white/20 px-5 py-2.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-white/40 hover:text-ink-primary"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
