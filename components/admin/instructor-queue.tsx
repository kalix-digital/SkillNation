'use client';

import { useState, type ReactNode } from 'react';
import { decideInstructorApplication, revokeInstructorProfile } from '@/app/admin/actions';
import { badgeFor } from '@/components/admin/admin-ui';
import { FieldError, fieldA11y } from '@/components/forms/field-error';
import { DialogLayer } from '@/components/shells/dialog-layer';
import { useDialogFocus } from '@/components/shells/use-dialog-focus';
import type { QueueApplication, ReviewDecision } from '@/modules/instructor';

/**
 * The review queue's actions (SN-FS-IM-F04/F05/F12).
 *
 * The dialogs follow the shared focus contract (`role="dialog" aria-modal`, focus moved in, trapped
 * and restored); submit stays disabled until the reason rules the use case enforces are met, and the
 * outcome copy is stated rather than offered as a switch, because SN-MOD-006 §9 makes the notice part
 * of the event.
 */
const DECISION_COPY: Record<ReviewDecision, string> = {
  approve: 'The applicant becomes an instructor: their profile is created, authoring is granted and they are notified with their profile link and commission terms.',
  reject: 'The applicant is told the reason and when they may apply again after the cooling period.',
  request_changes: 'The application returns to the applicant with your note, and they can revise it.',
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

export function InstructorQueue({
  applications,
  canRevoke,
}: {
  applications: QueueApplication[];
  canRevoke: boolean;
}) {
  const [deciding, setDeciding] = useState<QueueApplication | null>(null);
  const [revoking, setRevoking] = useState<QueueApplication | null>(null);
  const [decision, setDecision] = useState<ReviewDecision | ''>('');
  const [reason, setReason] = useState('');
  const [revokeReason, setRevokeReason] = useState('');

  const reasonValid = reason.trim().length >= 10 && reason.trim().length <= 1000;
  const decisionValid = decision !== '' && (decision === 'approve' || reasonValid);
  const revokeValid = revokeReason.trim().length >= 10 && revokeReason.trim().length <= 1000;

  function openDecision(row: QueueApplication) {
    setDecision('');
    setReason('');
    setDeciding(row);
  }

  function closeDecision() {
    setDeciding(null);
    setDecision('');
    setReason('');
  }

  function openRevoke(row: QueueApplication) {
    setRevokeReason('');
    setRevoking(row);
  }

  function closeRevoke() {
    setRevoking(null);
    setRevokeReason('');
  }

  return (
    <>
      <div
        role="region"
        aria-label="Instructor applications"
        tabIndex={0}
        className="mt-6 overflow-x-auto rounded-2xl border border-white/10 bg-surface-raised/80"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Instructor applications with their age, applicant, revision and earlier decisions
          </caption>
          <thead className="bg-white/5 text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Age</th>
              <th scope="col" className="px-4 py-3">Applicant</th>
              <th scope="col" className="px-4 py-3">State</th>
              <th scope="col" className="px-4 py-3">Revision</th>
              <th scope="col" className="px-4 py-3">Prior decisions</th>
              <th scope="col" className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {applications.map((application) => {
              const open = application.state === 'submitted' || application.state === 'changes_requested';
              return (
                <tr key={application.id}>
                  <td className="px-4 py-3 tabular-nums">{age(application.ageHours)}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{application.applicant.displayName}</p>
                    <p className="text-xs text-ink-muted">
                      {application.applicant.email ?? 'Email hidden for your role'}
                      {application.applicant.instructorStatus
                        ? ` · instructor ${application.applicant.instructorStatus}`
                        : ''}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold capitalize ${badgeFor(application.state)}`}>
                      {application.state.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{application.revision}</td>
                  <td className="px-4 py-3 text-xs text-ink-muted">
                    {application.priorDecisions.length === 0 ? (
                      '—'
                    ) : (
                      <ul className="space-y-1">
                        {application.priorDecisions.map((prior) => (
                          <li key={`${prior.revision}-${prior.state}`}>
                            rev {prior.revision} · {prior.state} · {shortDate(prior.decidedAt)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {open && (
                        <button type="button" className="btn-ghost !px-3 !py-1 text-xs" onClick={() => openDecision(application)}>
                          Review
                        </button>
                      )}
                      {canRevoke && application.applicant.instructorStatus === 'approved' && (
                        <button type="button" className="btn-ghost !px-3 !py-1 text-xs" onClick={() => openRevoke(application)}>
                          Revoke
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {applications.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-ink-secondary">
                  No applications in this state.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal open={deciding !== null} onClose={closeDecision} label="Record a decision">
        {deciding && (
          <form action={decideInstructorApplication} className="space-y-4">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">Review application</h2>
              <p className="mt-1 text-sm text-ink-secondary">
                {deciding.applicant.displayName} · revision {deciding.revision} · submitted{' '}
                {shortDate(deciding.submittedAt)}
              </p>
            </div>

            <input type="hidden" name="applicationId" value={deciding.id} />

            <div className="rounded-xl border border-white/10 bg-surface-base/50 p-4 text-sm space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Applicant details</p>
              <div>
                <p className="text-xs text-ink-muted">Areas of expertise</p>
                <p className="font-medium text-ink-primary">
                  {deciding.payload.expertise.length ? deciding.payload.expertise.join(', ') : '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Biography</p>
                <p className="whitespace-pre-line text-ink-secondary">{deciding.payload.biography}</p>
              </div>
              {deciding.payload.portfolioLinks.length > 0 && (
                <div>
                  <p className="text-xs text-ink-muted">Portfolio links</p>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-ink-secondary">
                    {deciding.payload.portfolioLinks.map((link) => (
                      <li key={link}>
                        <a
                          href={link}
                          target="_blank"
                          rel="noreferrer"
                          className="text-ember-from hover:underline break-all"
                        >
                          {link}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div>
                <p className="text-xs text-ink-muted">Identity reference</p>
                <p className="break-all text-ink-secondary">{deciding.payload.identityReference}</p>
              </div>
            </div>

            <div>
              <label htmlFor="decision" className="text-sm font-medium">Decision</label>
              <select
                id="decision"
                name="decision"
                required
                value={decision}
                onChange={(event) => setDecision(event.target.value as ReviewDecision | '')}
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
              <label htmlFor="reason" className="text-sm font-medium">
                Reason {decision === 'approve' ? '(optional)' : ''}
              </label>
              <textarea
                id="reason"
                name="reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={1000}
                className="mt-2 min-h-28 w-full rounded-xl border border-white/10 bg-surface-base/60 px-4 py-2.5 text-sm"
                {...fieldA11y('reason', decision !== 'approve' && decision !== '' && reason.trim().length < 10 ? 'Give a reason between 10 and 1,000 characters.' : undefined)}
              />
              <p className="mt-1 text-xs text-ink-muted">{reason.trim().length}/1000 characters · at least 10 unless approving</p>
              <FieldError
                field="reason"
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

      <Modal open={revoking !== null} onClose={closeRevoke} label="Revoke instructor access">
        {revoking && (
          <form action={revokeInstructorProfile} className="space-y-4">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">Revoke instructor access</h2>
              <p className="mt-1 text-sm text-ink-secondary">
                {revoking.applicant.displayName}&apos;s published courses leave the catalogue. Learners who
                already hold access keep it, and the instructor cannot apply again.
              </p>
            </div>

            <input type="hidden" name="accountId" value={revoking.applicant.accountId} />

            <div>
              <label htmlFor="revokeReason" className="text-sm font-medium">Reason</label>
              <textarea
                id="revokeReason"
                name="reason"
                required
                value={revokeReason}
                onChange={(event) => setRevokeReason(event.target.value)}
                maxLength={1000}
                className="mt-2 min-h-28 w-full rounded-xl border border-white/10 bg-surface-base/60 px-4 py-2.5 text-sm"
                {...fieldA11y('revokeReason', revokeReason.trim().length < 10 ? 'Give a reason between 10 and 1,000 characters.' : undefined)}
              />
              <p className="mt-1 text-xs text-ink-muted">{revokeReason.trim().length}/1000 characters · at least 10</p>
              <FieldError
                field="revokeReason"
                message={revokeReason.trim().length < 10 ? 'Give a reason between 10 and 1,000 characters.' : undefined}
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3">
              <button type="button" className="btn-ghost !py-2.5" onClick={closeRevoke}>
                Cancel
              </button>
              <button type="submit" className="btn-primary !py-2.5" disabled={!revokeValid}>
                Revoke access
              </button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
