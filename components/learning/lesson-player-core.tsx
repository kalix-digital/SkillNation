'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { LessonPayload } from '@/modules/learning';

type YtPlayer = {
  getCurrentTime(): number;
  getDuration(): number;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  destroy(): void;
};

declare global {
  interface Window {
    YT?: {
      Player: new (element: HTMLElement | string, options: Record<string, unknown>) => YtPlayer;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

const SAVE_INTERVAL_MS = 15_000;
const COMPLETE_RATIO = 0.95;

/**
 * SN-API-026: the download URL is minted per request and expires in 15 minutes, so it is fetched on
 * click rather than embedded in the page (SN-FS-CM-F24, SN-BR-308).
 */
export function ResourceDownload({ courseId, resourceId }: { courseId: string; resourceId: string }) {
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');

  async function download(): Promise<void> {
    setState('loading');
    try {
      const response = await fetch(`/api/v1/learn/${courseId}/resources/${resourceId}`);
      const body = (await response.json().catch(() => ({}))) as { data?: { url?: string } };
      if (!response.ok || !body.data?.url) {
        setState('error');
        return;
      }
      window.location.assign(body.data.url);
      setState('idle');
    } catch {
      setState('error');
    }
  }

  return (
    <span className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => void download()}
        disabled={state === 'loading'}
        className="rounded-full border border-surface-line bg-surface-overlay px-3.5 py-1.5 text-xs font-semibold text-ink-primary transition-colors hover:bg-surface-line/60 disabled:opacity-60"
      >
        {state === 'loading' ? 'Preparing…' : 'Download'}
      </button>
      {state === 'error' && (
        <span role="alert" className="text-xs text-red-400">
          The download link could not be created.
        </span>
      )}
    </span>
  );
}

function loadYouTubeApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  return new Promise((resolve) => {
    const existing = document.getElementById('youtube-iframe-api');
    if (existing) {
      window.onYouTubeIframeAPIReady = () => resolve();
      return;
    }
    const script = document.createElement('script');
    script.id = 'youtube-iframe-api';
    script.src = 'https://www.youtube.com/iframe_api';
    window.onYouTubeIframeAPIReady = () => resolve();
    document.head.appendChild(script);
  });
}

function formatTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '0:00';
  const whole = Math.floor(totalSeconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const seconds = whole % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

/**
 * Player (SN-UIS-001 s5.2): saves position every 15 s and auto-completes at 95% watched.
 * Position writes are deliberately frequent and cheap; they never recompute progress server-side
 * (SN-FS-SM s11).
 *
 * The frame carries the sample's rounded dark player with its own play control, time readout
 * and seek bar (course learning sample, 16 December 2026). A YouTube lesson reads its clock
 * through the IFrame API and the bar seeks it; a protected MP4 keeps its native controls
 * (`nodownload` stays on), and the bar under it is display-only progress, because the native
 * seek bar already seeks. Image and text lessons show no bar, because there is no clock to
 * show. Save and completion behaviour is unchanged. `onLocalProgress` lets the page banner
 * show the new course percent after a manual complete, without a reload.
 */
export function LessonPlayer({
  courseId,
  lesson,
  initialCompleted,
  initialPositionSeconds,
  entitled,
  resumeAt,
  onLocalProgress,
  onCompleteReady,
}: {
  courseId: string;
  lesson: LessonPayload['lesson'];
  navigation?: LessonPayload['navigation'];
  initialCompleted: boolean;
  initialPositionSeconds: number;
  entitled: boolean;
  resumeAt: number;
  onLocalProgress?: (percent: number | null) => void;
  onCompleteReady?: (complete: () => void) => void;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YtPlayer | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [completed, setCompleted] = useState(initialCompleted);
  const [percent, setPercent] = useState<number | null>(null);
  const [saved, setSaved] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const completionSent = useRef(initialCompleted);
  const [playing, setPlaying] = useState(false);
  const [clock, setClock] = useState<{ current: number; duration: number }>({ current: 0, duration: 0 });

  useEffect(() => {
    const timer = setInterval(() => {
      if (playerRef.current) {
        setClock({
          current: playerRef.current.getCurrentTime() || 0,
          duration: playerRef.current.getDuration() || 0,
        });
        return;
      }
      const video = videoRef.current;
      if (video) setClock({ current: video.currentTime || 0, duration: video.duration || 0 });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const readTime = useCallback((): { current: number; duration: number } => {
    if (playerRef.current) {
      return { current: playerRef.current.getCurrentTime(), duration: playerRef.current.getDuration() };
    }
    const video = videoRef.current;
    if (video) return { current: video.currentTime, duration: video.duration || 0 };
    return { current: 0, duration: 0 };
  }, []);

  const sendPosition = useCallback(
    async (seconds: number) => {
      if (!entitled) return;
      setSaved('saving');
      try {
        const response = await fetch(`/api/v1/learn/${courseId}/lessons/${lesson.id}/position`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ positionSeconds: Math.floor(seconds) }),
        });
        setSaved(response.ok ? 'saved' : 'error');
      } catch {
        setSaved('error');
      }
    },
    [courseId, entitled, lesson.id],
  );

  const markComplete = useCallback(async () => {
    if (!entitled || completionSent.current) return;
    completionSent.current = true;
    try {
      const response = await fetch(`/api/v1/learn/${courseId}/lessons/${lesson.id}/complete`, {
        method: 'POST',
      });
      const body = (await response.json().catch(() => ({}))) as {
        data?: { progress?: { percent?: number } };
      };
      if (response.ok) {
        setCompleted(true);
        const nextPercent = body.data?.progress?.percent ?? null;
        setPercent(nextPercent);
        onLocalProgress?.(nextPercent);
      } else {
        completionSent.current = false;
      }
    } catch {
      completionSent.current = false;
    }
  }, [courseId, entitled, lesson.id, onLocalProgress]);

  useEffect(() => {
    onCompleteReady?.(() => void markComplete());
  }, [markComplete, onCompleteReady]);

  const togglePlay = useCallback(async () => {
    if (playerRef.current) {
      if (playing) {
        playerRef.current.pauseVideo();
        setPlaying(false);
      } else {
        playerRef.current.playVideo();
        setPlaying(true);
      }
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      try {
        await video.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
      }
    } else {
      video.pause();
      setPlaying(false);
    }
  }, [playing]);

  const seekPercent = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (lesson.media?.provider !== 'youtube' || clock.duration <= 0) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      const target = ratio * clock.duration;
      playerRef.current?.seekTo(target, true);
      setClock((previous) => ({ ...previous, current: target }));
    },
    [clock.duration, lesson.media?.provider],
  );

  // YouTube lessons: the IFrame API is the only way to read playback time, so it is loaded lazily.
  useEffect(() => {
    if (lesson.media?.provider !== 'youtube' || !mountRef.current) return;
    let cancelled = false;

    void loadYouTubeApi().then(() => {
      if (cancelled || !mountRef.current || !window.YT) return;
      const id = new URL(lesson.media!.playbackUrl).pathname.split('/').filter(Boolean).at(-1) ?? '';
      // The IFrame API replaces the mount node, so keep its parent to find the frame afterwards.
      const host = mountRef.current.parentElement;
      playerRef.current = new window.YT.Player(mountRef.current, {
        videoId: id,
        // ADR-009/SN-SEC-001 s8: free and preview lessons must use the privacy-enhanced player.
        host: 'https://www.youtube-nocookie.com',
        // cc_load_policy shows the captions the video already carries (SN-UIS-001 s5.2).
        playerVars: { rel: 0, modestbranding: 1, cc_load_policy: 1, start: Math.floor(resumeAt) },
        events: {
          onReady: () => {
            host?.querySelector('iframe')?.setAttribute('title', `Video: ${lesson.title}`);
          },
        },
      });
    });

    return () => {
      cancelled = true;
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, [lesson.media, lesson.title, resumeAt]);

  // Position saving and auto-completion.
  useEffect(() => {
    if (!entitled) return;
    const timer = setInterval(() => {
      const { current, duration } = readTime();
      if (current > 0) void sendPosition(current);
      if (duration > 0 && current / duration >= COMPLETE_RATIO) void markComplete();
    }, SAVE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [entitled, markComplete, readTime, sendPosition]);

  const hasClock = lesson.media?.provider === 'youtube' || lesson.media?.provider === 'protected';
  const barPercent =
    clock.duration > 0 ? Math.min(100, Math.max(0, (clock.current / clock.duration) * 100)) : 0;

  return (
    <div>
      <div className="overflow-hidden rounded-card border border-surface-line bg-black shadow-lg shadow-black/40">
        <div className="relative aspect-video w-full">
          {lesson.media?.provider === 'youtube' ? (
            <div ref={mountRef} className="h-full w-full" />
          ) : lesson.media ? (
            <video
              ref={videoRef}
              className="h-full w-full"
              aria-label={`Video: ${lesson.title}`}
              controls
              controlsList="nodownload"
              onContextMenu={(event) => event.preventDefault()}
              src={lesson.media.playbackUrl}
            />
          ) : lesson.imageUrl ? (
            <img src={lesson.imageUrl} alt={lesson.title} className="h-full w-full object-contain" />
          ) : (
            <div className="flex h-full items-center justify-center p-6 text-center text-sm text-ink-secondary">
              This lesson has no video. Read the lesson overview below.
            </div>
          )}
          {lesson.media && !playing && (
            <button
              type="button"
              onClick={() => void togglePlay()}
              aria-label={`Play video: ${lesson.title}`}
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

        {hasClock && (
          <div className="border-t border-surface-line bg-surface-raised px-4 pb-3 pt-2.5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void togglePlay()}
                aria-label={playing ? 'Pause video' : 'Play video'}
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
                role={lesson.media?.provider === 'youtube' ? 'slider' : 'progressbar'}
                aria-label={
                  lesson.media?.provider === 'youtube'
                    ? 'Seek video'
                    : `${lesson.title} playback progress`
                }
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(barPercent)}
                onClick={seekPercent}
              >
                <div className="relative top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-surface-line">
                  <div
                    className="h-full rounded-full bg-violet-accent transition-[width] duration-500"
                    style={{ width: `${barPercent}%` }}
                  />
                </div>
              </div>
            </div>
            {lesson.media?.provider === 'protected' && (
              <p className="mt-1.5 text-[11px] text-ink-muted">
                Use the video controls to play, pause and seek. This bar shows how much you have
                watched.
              </p>
            )}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn-primary !py-2.5"
          onClick={() => void markComplete()}
          disabled={!entitled || completed}
        >
          {completed ? 'Completed' : 'Mark complete'}
        </button>
        {completed && percent !== null && (
          <span className="text-sm text-ink-secondary">Course progress {percent}%</span>
        )}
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
