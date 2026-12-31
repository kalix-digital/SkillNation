'use client';

import { useActionState, useState } from 'react';
import {
  addStudentAction,
  createLinkAction,
  removeStudentAction,
  revokeLinkAction,
  setVisibilityAction,
  type AccessFormState,
} from '@/app/(learner)/instructor/courses/[courseId]/access-actions';
import { VISIBILITIES, visibilityLabel } from '@/modules/private-courses/rules';
import type {
  CourseAccessSettings,
  CourseVisibility,
} from '@/modules/private-courses/domain/private-course';

const INITIAL: AccessFormState = { ok: false, message: '' };

const FIELD =
  'mt-1 w-full rounded-xl border border-line-strong bg-surface-base px-4 py-2.5 text-sm text-ink-primary';
const LABEL = 'text-xs font-semibold uppercase tracking-wide text-ink-muted';
const CARD = 'rounded-2xl border border-white/10 bg-surface-raised/80 p-5';
const BTN =
  'inline-flex items-center justify-center rounded-full border border-white/15 bg-surface-overlay px-5 py-2.5 text-sm font-semibold text-ink-primary transition-colors hover:border-white/30 disabled:cursor-not-allowed disabled:opacity-50';

const VISIBILITY_HELP: Record<CourseVisibility, string> = {
  public: 'Shown in the catalogue, search and suggestions. Anyone can enrol.',
  link: 'Hidden from the catalogue. Anyone with the share link can open the page and join.',
  list: 'Hidden from the catalogue. Only students on your list can join, and they still need the share link.',
};

function Feedback({ state }: { state: AccessFormState }): React.JSX.Element | null {
  if (!state.message) return null;
  return (
    <p
      role={state.ok ? 'status' : 'alert'}
      className={`mt-3 rounded-xl border px-4 py-2.5 text-sm ${
        state.ok
          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
          : 'border-red-500/30 bg-red-500/10 text-red-200'
      }`}
    >
      {state.message}
    </p>
  );
}

function StatusChip({ status, joined }: { status: string; joined: boolean }): React.JSX.Element {
  const label = !joined ? 'Invited' : status === 'completed' ? 'Completed' : 'Joined';
  const tone = !joined
    ? 'bg-[#FBBF24]/20 text-[#FCD34D]'
    : status === 'completed'
      ? 'bg-[#34D399]/20 text-[#6EE7B7]'
      : 'bg-violet-accent/20 text-violet-accent';
  return <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${tone}`}>{label}</span>;
}

export function CourseAccessPanel({
  courseId,
  courseLive,
  settings,
}: {
  courseId: string;
  courseLive: boolean;
  settings: CourseAccessSettings | null;
}): React.JSX.Element {
  const [visibilityState, visibilityAction, visibilityPending] = useActionState(
    setVisibilityAction,
    INITIAL,
  );
  const [linkState, linkAction, linkPending] = useActionState(createLinkAction, INITIAL);
  const [revokeState, revokeAction, revokePending] = useActionState(revokeLinkAction, INITIAL);
  const [addState, addAction, addPending] = useActionState(addStudentAction, INITIAL);
  const [removeState, removeAction, removePending] = useActionState(removeStudentAction, INITIAL);
  const [copied, setCopied] = useState(false);

  if (!settings) {
    return (
      <div className={`mt-4 ${CARD}`}>
        <p className="text-sm text-ink-secondary">Access settings are not available for this course.</p>
      </div>
    );
  }

  const shareUrl =
    linkState.token && typeof window !== 'undefined'
      ? `${window.location.origin}/join/${linkState.token}`
      : null;

  async function copyLink(): Promise<void> {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="mt-4 space-y-4" id="private-access">
      {!courseLive && (
        <p className="rounded-xl border border-[#FBBF24]/30 bg-[#FBBF24]/10 px-4 py-3 text-sm text-[#FCD34D]">
          This course is not published and approved yet. A private link and the student list only
          work after an administrator publishes the course.
        </p>
      )}

      {/* 1. Visibility */}
      <form action={visibilityAction} className={CARD}>
        <input type="hidden" name="courseId" value={courseId} />
        <h3 className="text-base font-extrabold tracking-tight">Who can see this course</h3>
        <p className="mt-1 text-sm text-ink-secondary">
          Price stays a separate setting. A private course can still be free or paid.
        </p>
        <fieldset className="mt-4 grid gap-2">
          <legend className="sr-only">Course visibility</legend>
          {VISIBILITIES.map((value) => (
            <label
              key={value}
              className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-surface-base/50 px-4 py-3 text-sm"
            >
              <input
                type="radio"
                name="visibility"
                value={value}
                defaultChecked={settings.visibility === value}
                className="mt-1 h-4 w-4 accent-violet-accent"
              />
              <span>
                <span className="block font-semibold text-ink-primary">{visibilityLabel(value)}</span>
                <span className="mt-0.5 block text-xs text-ink-secondary">
                  {VISIBILITY_HELP[value]}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
        <button type="submit" disabled={visibilityPending} className={`mt-4 ${BTN}`}>
          {visibilityPending ? 'Saving…' : 'Save visibility'}
        </button>
        <Feedback state={visibilityState} />
      </form>

      {/* 2. Share link */}
      <div className={CARD}>
        <h3 className="text-base font-extrabold tracking-tight">Share link</h3>
        <p className="mt-1 text-sm text-ink-secondary">
          The link brings a learner to this course. It does not skip sign in. The full link is shown
          only when it is made, so copy it then. Making a new link stops the old one.
        </p>

        {settings.link ? (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-surface-base/50 px-4 py-3 text-sm">
            <StatusChip status="active" joined={settings.link.active} />
            <span className="text-ink-secondary">
              {settings.link.active
                ? settings.link.expiresAt
                  ? `Works until ${new Date(settings.link.expiresAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}.`
                  : 'No end date.'
                : 'This link has expired.'}
            </span>
          </div>
        ) : (
          <p className="mt-4 text-sm text-ink-muted">No share link yet.</p>
        )}

        {shareUrl && (
          <div className="mt-4 rounded-xl border border-violet-accent/40 bg-violet-accent/10 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-violet-accent">
              Your new share link
            </p>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
              <code className="min-w-0 flex-1 break-all rounded-lg bg-surface-base px-3 py-2 text-xs text-ink-primary">
                {shareUrl}
              </code>
              <button type="button" onClick={() => void copyLink()} className={BTN}>
                {copied ? 'Copied' : 'Copy link'}
              </button>
            </div>
            <p className="mt-2 text-xs text-ink-secondary">
              Save it now. For safety the site keeps only a scrambled copy, so this page cannot show
              it again after you leave.
            </p>
          </div>
        )}

        <form action={linkAction} className="mt-4 flex flex-wrap items-end gap-3">
          <input type="hidden" name="courseId" value={courseId} />
          <label className="min-w-[12rem] flex-1">
            <span className={LABEL}>End date (optional)</span>
            <input type="datetime-local" name="expiresAt" className={FIELD} />
          </label>
          <button type="submit" disabled={linkPending} className={BTN}>
            {linkPending ? 'Making…' : settings.link ? 'Make a new link' : 'Create link'}
          </button>
        </form>
        <Feedback state={linkState} />

        {settings.link && (
          <form action={revokeAction} className="mt-3">
            <input type="hidden" name="courseId" value={courseId} />
            <button
              type="submit"
              disabled={revokePending}
              className="inline-flex items-center justify-center rounded-full border border-red-400/40 px-5 py-2.5 text-sm font-semibold text-red-200 transition-colors hover:bg-red-500/10 disabled:opacity-50"
            >
              {revokePending ? 'Turning off…' : 'Turn off link'}
            </button>
          </form>
        )}
        <Feedback state={revokeState} />
      </div>

      {/* 3. Student list */}
      <div className={CARD}>
        <h3 className="text-base font-extrabold tracking-tight">Student list</h3>
        <p className="mt-1 text-sm text-ink-secondary">
          Used when visibility is “Only my student list”. Add a student by email before they join, or
          by their student ID (for example @amaka).
        </p>

        <form action={addAction} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <input type="hidden" name="courseId" value={courseId} />
          <label>
            <span className={LABEL}>Email</span>
            <input type="email" name="email" placeholder="student@school.edu" className={FIELD} />
          </label>
          <label>
            <span className={LABEL}>or Student ID</span>
            <input
              name="studentId"
              placeholder="@amaka"
              autoCapitalize="characters"
              className={FIELD}
            />
          </label>
          <button type="submit" disabled={addPending} className={BTN}>
            {addPending ? 'Adding…' : 'Add student'}
          </button>
        </form>
        <Feedback state={addState} />

        {settings.students.length === 0 ? (
          <p className="mt-4 text-sm text-ink-muted">No students on the list yet.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {settings.students.map((student) => (
              <li
                key={student.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-surface-base/50 px-4 py-3 text-sm"
              >
                <span className="min-w-0">
                  <span className="block break-all font-semibold text-ink-primary">{student.email}</span>
                  <span className="mt-0.5 block text-xs text-ink-secondary">
                    {student.studentId ? `Student ID ${student.studentId} · ` : 'No account yet · '}
                    {student.joined ? `${student.percent}% complete` : 'Invited'}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <StatusChip status={student.status} joined={student.joined} />
                  <form action={removeAction}>
                    <input type="hidden" name="courseId" value={courseId} />
                    <input type="hidden" name="studentRowId" value={student.id} />
                    <button
                      type="submit"
                      disabled={removePending}
                      className="inline-flex items-center justify-center rounded-full border border-red-400/40 px-4 py-2 text-xs font-semibold text-red-200 transition-colors hover:bg-red-500/10 disabled:opacity-50"
                    >
                      Remove
                    </button>
                  </form>
                </span>
              </li>
            ))}
          </ul>
        )}
        <Feedback state={removeState} />
      </div>
    </div>
  );
}
