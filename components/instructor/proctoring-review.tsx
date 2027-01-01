'use client';

import { useState } from 'react';

export type ProctorPhotoView = {
  photoId: string;
  kind: 'reference' | 'capture';
  capturedAt: string;
  deleteAfter: string;
};

export type ProctorAttemptView = {
  attemptId: string;
  studentName: string;
  studentId: string | null;
  email: string;
  startedAt: string;
  submittedAt: string | null;
  status: string;
  scorePercent: number | null;
  passed: boolean | null;
  consentAt: string | null;
  counts: Record<string, number>;
  photoCount: number;
  hasReference: boolean;
  riskFlags: string[];
  events: { eventId: string; eventType: string; occurredAt: string; detail: Record<string, unknown> }[];
  photos: ProctorPhotoView[];
};

const CARD = 'rounded-2xl border border-white/10 bg-white/[0.03] p-5';

const EVENT_LABELS: Record<string, string> = {
  app_background: 'App in background',
  app_switch: 'App switch',
  screen_minimized: 'Screen minimised',
  screenshot: 'Screenshot',
  no_face: 'No face',
  multiple_faces: 'Multiple faces',
  different_face: 'Face mismatch',
  looked_away: 'Looked away',
  tab_switch: 'Tab switch',
  window_blur: 'Window blur',
  fullscreen_exit: 'Fullscreen exit',
};

const FLAG_LABELS: Record<string, string> = {
  face_mismatch: 'Face mismatch',
  multiple_faces: 'Multiple faces',
  no_face: 'No face seen',
  app_switches: 'App switches',
  tab_switches: 'Tab switches',
  no_consent: 'No consent recorded',
  no_reference_photo: 'No reference photo',
};

function PhotoButton({ photoId }: { photoId: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function open(): Promise<void> {
    if (url) {
      setUrl(null);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/v1/proctoring-photos/${photoId}`, { cache: 'no-store' });
      const payload = (await response.json().catch(() => ({}))) as { data?: { url?: string }; error?: { message?: string } };
      if (!response.ok || !payload.data?.url) {
        setError(payload.error?.message ?? 'Cannot open this photo.');
        return;
      }
      setUrl(payload.data.url);
    } catch {
      setError('Cannot open this photo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="inline-block">
      <button type="button" onClick={() => void open()} className="text-xs font-semibold text-violet-accent underline" disabled={busy}>
        {busy ? 'Opening…' : url ? 'Hide photo' : 'View photo'}
      </button>
      {error ? <p className="mt-1 text-xs text-red-300">{error}</p> : null}
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="Proctoring photo" className="mt-2 max-h-56 rounded-lg border border-white/10" />
      ) : null}
    </div>
  );
}

/**
 * The instructor proctoring review (SN-QZ-001 Phase 4 s8): behaviour counts, risk flags, events and
 * private photos per attempt. A reviewer can mark a face mismatch after comparing the photos.
 */
export function ProctoringReview({ attempts }: { attempts: ProctorAttemptView[] }) {
  const [rows, setRows] = useState(attempts);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function flag(attemptId: string): Promise<void> {
    setBusyId(attemptId);
    setError(null);
    try {
      const response = await fetch(`/api/v1/quiz-attempts/${attemptId}/flag-mismatch`, { method: 'POST' });
      const payload = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!response.ok) {
        setError(payload.error?.message ?? 'Cannot record the mismatch.');
        return;
      }
      const eventId = (payload as { data?: string }).data ?? '';
      setRows((prev) =>
        prev.map((row) =>
          row.attemptId === attemptId
            ? {
                ...row,
                counts: { ...row.counts, different_face: (row.counts.different_face ?? 0) + 1 },
                riskFlags: row.riskFlags.includes('face_mismatch') ? row.riskFlags : [...row.riskFlags, 'face_mismatch'],
                events: [
                  ...row.events,
                  {
                    eventId,
                    eventType: 'different_face',
                    occurredAt: new Date().toISOString(),
                    detail: { source: 'instructor_review' },
                  },
                ],
              }
            : row,
        ),
      );
    } catch {
      setError('Cannot record the mismatch.');
    } finally {
      setBusyId(null);
    }
  }

  if (rows.length === 0) {
    return <p className="text-sm text-ink-secondary">No attempts for this quiz yet.</p>;
  }

  return (
    <div className="space-y-4">
      {error ? <p className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-2 text-sm text-red-200">{error}</p> : null}
      {rows.map((row) => (
        <section key={row.attemptId} className={CARD}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-ink-primary">{row.studentName}</h2>
              <p className="text-xs text-ink-muted">
                {row.studentId ?? row.email} · Started {new Date(row.startedAt).toLocaleString()}
                {row.submittedAt ? ` · Submitted ${new Date(row.submittedAt).toLocaleString()}` : ''} ·{' '}
                {row.status.replace('_', ' ')}
                {row.scorePercent !== null ? ` · ${row.scorePercent}%` : ''}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Consent: {row.consentAt ? new Date(row.consentAt).toLocaleString() : 'not recorded'} · Photos:{' '}
                {row.photoCount} · Reference photo: {row.hasReference ? 'yes' : 'no'}
              </p>
            </div>
            <div className="flex flex-wrap gap-1">
              {row.riskFlags.length === 0 ? (
                <span className="rounded-full bg-emerald-400/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">No risk flags</span>
              ) : (
                row.riskFlags.map((flag) => (
                  <span key={flag} className="rounded-full bg-red-400/10 px-2 py-0.5 text-[11px] font-semibold text-red-300">
                    {FLAG_LABELS[flag] ?? flag}
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {Object.entries(EVENT_LABELS).map(([key, label]) => (
              <div key={key} className="rounded-xl border border-white/5 px-3 py-2">
                <p className="text-[11px] text-ink-muted">{label}</p>
                <p className="text-sm font-semibold tabular-nums text-ink-primary">{row.counts[key] ?? 0}</p>
              </div>
            ))}
          </div>

          {row.photos.length > 0 ? (
            <div className="mt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Face photos</h3>
              <ul className="mt-2 space-y-2">
                {row.photos.map((photo) => (
                  <li key={photo.photoId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/5 px-3 py-2 text-xs text-ink-secondary">
                    <span>
                      {photo.kind === 'reference' ? 'Reference' : 'Capture'} · {new Date(photo.capturedAt).toLocaleString()} · deleted after{' '}
                      {new Date(photo.deleteAfter).toLocaleDateString()}
                    </span>
                    <PhotoButton photoId={photo.photoId} />
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="mt-4 text-xs text-ink-muted">No face photos recorded.</p>
          )}

          {row.events.length > 0 ? (
            <div className="mt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Events</h3>
              <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto text-xs text-ink-secondary">
                {row.events.map((event) => (
                  <li key={event.eventId}>
                    {new Date(event.occurredAt).toLocaleTimeString()} — {EVENT_LABELS[event.eventType] ?? event.eventType}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="mt-4">
            <button
              type="button"
              onClick={() => void flag(row.attemptId)}
              disabled={busyId === row.attemptId}
              className="rounded-xl border border-white/15 px-3 py-1.5 text-xs font-semibold text-ink-primary disabled:opacity-50"
            >
              {busyId === row.attemptId ? 'Recording…' : 'Mark face mismatch'}
            </button>
          </div>
        </section>
      ))}
    </div>
  );
}
