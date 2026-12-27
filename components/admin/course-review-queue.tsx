'use client';

import { useState, type ReactNode } from 'react';
import { decideCourseReview } from '@/app/admin/actions';
import { badgeFor } from '@/components/admin/admin-ui';
import { FieldError, fieldA11y } from '@/components/forms/field-error';
import { DialogLayer } from '@/components/shells/dialog-layer';
import { useDialogFocus } from '@/components/shells/use-dialog-focus';
import type { CourseDecision, ReviewQueueCourse } from '@/modules/moderation';

/**
 * The course review queue's decision action (SN-FS-ADM-F30/F31, SN-FS-CM-001 F14).
 *
 * The table carries what F30 asks a reviewer to see before deciding — the wait, the owner, a
 * curriculum sample and the earlier decisions — and the dialog follows the shared focus contract
 * P10-1 slice E used. Submit stays disabled until `decideCourse`'s own reason rule is met, so the
 * button cannot post a decision the use case would refuse (SN-CMS-001 D6).
 */
const DECISION_COPY: Record<CourseDecision, string> = {
  approve: 'The owner is told the course passed. It stays submitted until an administrator publishes it.',
  reject: 'The course returns to the owner as a draft, with your reason as the guidance.',
  request_changes: 'The course returns to the owner as a draft, with your reason as the guidance.',
};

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
      <div className="fixed inset-0 z-40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={label}>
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

function shortDate(iso: string | null): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(iso),
  );
}

function age(hours: number): string {
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

export function CourseReviewQueue({ courses }: { courses: ReviewQueueCourse[] }) {
  const [reviewing, setReviewing] = useState<ReviewQueueCourse | null>(null);
  const [decision, setDecision] = useState<CourseDecision | ''>('');
  const [reason, setReason] = useState('');

  const reasonValid = reason.trim().length >= 10 && reason.trim().length <= 1000;
  const decisionValid = decision !== '' && (decision === 'approve' || reasonValid);

  function openDecision(course: ReviewQueueCourse) {
    setDecision('');
    setReason('');
    setReviewing(course);
  }

  function closeDecision() {
    setReviewing(null);
    setDecision('');
    setReason('');
  }

  return (
    <>
      <div
        role="region"
        aria-label="Courses awaiting review"
        tabIndex={0}
        className="mt-6 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Courses waiting for a moderation decision, with their wait, owner, curriculum sample and
            earlier decisions
          </caption>
          <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Waiting</th>
              <th scope="col" className="px-4 py-3">Course</th>
              <th scope="col" className="px-4 py-3">Curriculum</th>
              <th scope="col" className="px-4 py-3">Prior decisions</th>
              <th scope="col" className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {courses.map((course) => (
              <tr key={course.id}>
                <td className="px-4 py-3 tabular-nums">{age(course.ageHours)}</td>
                <td className="px-4 py-3">
                  <p className="font-medium">{course.title}</p>
                  <p className="text-xs text-ink-muted">
                    {course.owner} · submitted {shortDate(course.submittedAt)}
                  </p>
                </td>
                <td className="px-4 py-3 text-xs text-ink-muted">
                  {course.chapters.length === 0 ? (
                    '—'
                  ) : (
                    <ul className="space-y-1">
                      {course.chapters.slice(0, 4).map((chapter) => (
                        <li key={chapter.title}>
                          {chapter.title} · {chapter.lessons} lesson{chapter.lessons === 1 ? '' : 's'}
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-ink-muted">
                  {course.priorDecisions.length === 0 ? (
                    '—'
                  ) : (
                    <ul className="space-y-1">
                      {course.priorDecisions.map((prior) => (
                        <li key={`${prior.decidedAt}-${prior.decision}`}>
                          {prior.decision.replace('_', ' ')} · {shortDate(prior.decidedAt)}
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    className="btn-ghost !px-3 !py-1 text-xs"
                    onClick={() => openDecision(course)}
                  >
                    Review
                  </button>
                </td>
              </tr>
            ))}
            {courses.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-ink-secondary">
                  No courses are waiting for review.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal open={reviewing !== null} onClose={closeDecision} label="Record a moderation decision">
        {reviewing && (
          <form action={decideCourseReview} className="space-y-4">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">Review course</h2>
              <p className="mt-1 text-sm text-ink-secondary">
                {reviewing.title} · {reviewing.owner} · submitted {shortDate(reviewing.submittedAt)}
              </p>
            </div>

            <input type="hidden" name="courseId" value={reviewing.id} />

            <div>
              <label htmlFor="courseDecision" className="text-sm font-medium">Decision</label>
              <select
                id="courseDecision"
                name="decision"
                required
                value={decision}
                onChange={(event) => setDecision(event.target.value as CourseDecision | '')}
                className="mt-2 w-full rounded-xl border border-white/10 bg-surface-base/60 px-4 py-2.5 text-sm"
              >
                <option value="">Choose a decision</option>
                <option value="approve">Approve</option>
                <option value="request_changes">Request changes</option>
                <option value="reject">Reject</option>
              </select>
              {decision && <p className="mt-2 text-xs text-ink-muted">{DECISION_COPY[decision]}</p>}
            </div>

            <div>
              <label htmlFor="courseReason" className="text-sm font-medium">
                Reason {decision === 'approve' ? '(not used on approval)' : ''}
              </label>
              <textarea
                id="courseReason"
                name="reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={1000}
                className="mt-2 min-h-28 w-full rounded-xl border border-white/10 bg-surface-base/60 px-4 py-2.5 text-sm"
                {...fieldA11y(
                  'courseReason',
                  decision !== 'approve' && decision !== '' && reason.trim().length < 10
                    ? 'Give a reason between 10 and 1,000 characters.'
                    : undefined,
                )}
              />
              <p className="mt-1 text-xs text-ink-muted">
                {reason.trim().length}/1000 characters · at least 10 unless approving
              </p>
              <FieldError
                field="courseReason"
                message={
                  decision !== 'approve' && decision !== '' && reason.trim().length < 10
                    ? 'Give a reason between 10 and 1,000 characters.'
                    : undefined
                }
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3">
              <button type="button" className="btn-ghost !py-2.5" onClick={closeDecision}>
                Cancel
              </button>
              <button type="submit" className="btn-primary !py-2.5" disabled={!decisionValid}>
                Record decision
              </button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
