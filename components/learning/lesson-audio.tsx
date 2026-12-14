'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * The audio view for a lesson whose protected file is sound (P8-44, 16 December 2026).
 *
 * The catalogue stores protected media as one signed playback file. An audio lesson
 * is that file with an audio extension (.mp3, .m4a, .aac, .ogg, .wav); there is no
 * separate audio type in the authoring screens yet, so this page keys on the file,
 * not on a flag that does not exist.
 *
 * The frame matches the video player: the same dark card, violet play button, time
 * readout and seek bar. The lesson picture, when the record carries one, sits behind
 * it at low opacity so the frame keeps the learning page's shape. Position saves on
 * the same 15-second clock as the video player, and a lesson is marked complete at
 * 95% heard, through the same endpoints the video player uses. A preview lesson
 * plays but saves nothing.
 */

function formatTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '0:00';
  const whole = Math.floor(totalSeconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const seconds = whole % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

const SAVE_INTERVAL_MS = 15_000;
const COMPLETE_RATIO = 0.95;

/** True when a playback URL names an audio file, query string aside. */
export function isAudioUrl(url: string): boolean {
  try {
    return /\.(mp3|m4a|aac|ogg|wav|opus)$/i.test(new URL(url).pathname);
  } catch {
    return /\.(mp3|m4a|aac|ogg|wav|opus)(\?|$)/i.test(url);
  }
}

export function LessonAudio({
  courseId,
  lessonId,
  title,
  src,
  imageUrl,
  initialPositionSeconds,
  entitled,
  onLocalProgress,
  onCompleteReady,
}: {
  courseId: string;
  lessonId: string;
  title: string;
  src: string;
  imageUrl: string | null;
  initialPositionSeconds: number;
  entitled: boolean;
  onLocalProgress?: (percent: number | null) => void;
  onCompleteReady?: (complete: () => void) => void;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [clock, setClock] = useState<{ current: number; duration: number }>({ current: 0, duration: 0 });
  const [completed, setCompleted] = useState(false);
  const [saved, setSaved] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const completionSent = useRef(false);

  useEffect(() => {
    const timer = setInterval(() => {
      const audio = audioRef.current;
      if (audio) setClock({ current: audio.currentTime || 0, duration: audio.duration || 0 });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const complete = useCallback(async () => {
    if (!entitled || completionSent.current) return;
    completionSent.current = true;
    try {
      const response = await fetch(`/api/v1/learn/${courseId}/lessons/${lessonId}/complete`, {
        method: 'POST',
      });
      const body = (await response.json().catch(() => ({}))) as {
        data?: { progress?: { percent?: number } };
      };
      if (response.ok) {
        setCompleted(true);
        onLocalProgress?.(body.data?.progress?.percent ?? null);
      } else {
        completionSent.current = false;
      }
    } catch {
      completionSent.current = false;
    }
  }, [courseId, entitled, lessonId, onLocalProgress]);

  useEffect(() => {
    onCompleteReady?.(() => void complete());
  }, [complete, onCompleteReady]);

  useEffect(() => {
    if (!entitled) return;
    const timer = setInterval(() => {
      const audio = audioRef.current;
      if (!audio) return;
      const current = audio.currentTime || 0;
      const duration = audio.duration || 0;
      if (current > 0) {
        setSaved('saving');
        void fetch(`/api/v1/learn/${courseId}/lessons/${lessonId}/position`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ positionSeconds: Math.floor(current) }),
        })
          .then((response) => setSaved(response.ok ? 'saved' : 'error'))
          .catch(() => setSaved('error'));
      }
      if (duration > 0 && current / duration >= COMPLETE_RATIO) void complete();
    }, SAVE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [complete, courseId, entitled, lessonId]);

  async function togglePlay(): Promise<void> {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      try {
        await audio.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
      }
    } else {
      audio.pause();
      setPlaying(false);
    }
  }

  function seek(event: React.MouseEvent<HTMLDivElement>) {
    const audio = audioRef.current;
    if (!audio || !clock.duration) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * clock.duration;
    setClock({ current: audio.currentTime, duration: clock.duration });
  }

  const barPercent =
    clock.duration > 0 ? Math.min(100, Math.max(0, (clock.current / clock.duration) * 100)) : 0;

  return (
    <div>
      <div className="relative aspect-video w-full overflow-hidden rounded-t-card border border-b-0 border-surface-line bg-black shadow-lg shadow-black/40">
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" aria-hidden="true" />
        ) : (
          <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(120deg,#2E1065_0%,#4C1D95_55%,#0A0A0F_100%)]" />
        )}
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
          <span
            aria-hidden="true"
            className="flex h-20 w-20 items-center justify-center rounded-full bg-violet-accent text-white shadow-2xl shadow-violet-accent/40 sm:h-24 sm:w-24"
          >
            <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4" />
            </svg>
          </span>
          <p className="max-w-md text-sm font-semibold text-white sm:text-base">{title}</p>
          <p className="text-xs text-white/70">Audio lesson — press play to listen.</p>
        </div>
        {!playing && (
          <button
            type="button"
            onClick={() => void togglePlay()}
            aria-label={`Play audio: ${title}`}
            className="absolute inset-0 flex items-center justify-center bg-black/25 transition-colors hover:bg-black/35"
          >
            <span aria-hidden="true" className="flex h-16 w-16 items-center justify-center rounded-full bg-black/80 text-white shadow-2xl ring-1 ring-white/25 sm:h-20 sm:w-20">
              <svg viewBox="0 0 24 24" className="h-8 w-8 translate-x-0.5" fill="currentColor">
                <path d="M8 5.5v13l11-6.5-11-6.5Z" />
              </svg>
            </span>
          </button>
        )}
      </div>

      <div className="rounded-b-card border border-surface-line bg-surface-raised px-4 pb-3 pt-2.5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void togglePlay()}
            aria-label={playing ? 'Pause audio' : 'Play audio'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-accent text-white transition-opacity hover:opacity-90"
          >
            {playing ? (
              <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-4 w-4 translate-x-px" aria-hidden="true" fill="currentColor">
                <path d="M8 5.5v13l11-6.5-11-6.5Z" />
              </svg>
            )}
          </button>
          <span className="shrink-0 text-[11px] tabular-nums text-ink-secondary" aria-hidden="true">
            {formatTime(clock.current)} / {formatTime(clock.duration)}
          </span>
          <div
            className="h-4 flex-1 cursor-pointer"
            role="slider"
            aria-label="Seek audio"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(barPercent)}
            onClick={seek}
          >
            <div className="relative top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-surface-line">
              <div
                className="h-full rounded-full bg-violet-accent transition-[width] duration-500"
                style={{ width: `${barPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <audio
        ref={(node) => {
          audioRef.current = node;
          if (node && initialPositionSeconds > 0) {
            node.onloadedmetadata = () => {
              node.currentTime = Math.min(initialPositionSeconds, node.duration || initialPositionSeconds);
            };
          }
        }}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onContextMenu={(event) => event.preventDefault()}
      />

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn-primary !py-2.5"
          onClick={() => void complete()}
          disabled={!entitled || completed}
        >
          {completed ? 'Completed' : 'Mark complete'}
        </button>
        <span className="text-xs text-ink-muted">
          {!entitled
            ? 'Enrol to save your progress.'
            : saved === 'saving'
              ? 'Saving position…'
              : saved === 'saved'
                ? 'Position saved'
                : saved === 'error'
                  ? 'Position could not be saved'
                  : ''}
        </span>
      </div>
    </div>
  );
}
