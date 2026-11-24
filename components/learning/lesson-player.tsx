'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { formatBytes } from '@/lib/format';
import type { LessonPayload } from '@/modules/learning';

type YtPlayer = {
  getCurrentTime(): number;
  getDuration(): number;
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
function ResourceDownload({ courseId, resourceId }: { courseId: string; resourceId: string }) {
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
        className="rounded border border-line-strong px-2 py-1 text-xs font-medium"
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

/**
 * Player (SN-UIS-001 s5.2): saves position every 15 s and auto-completes at 95% watched.
 * Position writes are deliberately frequent and cheap; they never recompute progress server-side
 * (SN-FS-SM s11).
 */
export function LessonPlayer({
  courseId,
  lesson,
  navigation,
  initialCompleted,
  initialPositionSeconds,
  entitled,
  resumeAt,
}: {
  courseId: string;
  lesson: LessonPayload['lesson'];
  navigation: LessonPayload['navigation'];
  initialCompleted: boolean;
  initialPositionSeconds: number;
  entitled: boolean;
  resumeAt: number;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YtPlayer | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [completed, setCompleted] = useState(initialCompleted);
  const [percent, setPercent] = useState<number | null>(null);
  const [saved, setSaved] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const completionSent = useRef(initialCompleted);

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
        setPercent(body.data?.progress?.percent ?? null);
      } else {
        completionSent.current = false;
      }
    } catch {
      completionSent.current = false;
    }
  }, [courseId, entitled, lesson.id]);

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

  return (
    <div>
      <div className="aspect-video w-full overflow-hidden rounded-card border border-surface-line bg-black">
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
          <div className="flex h-full items-center justify-center text-sm text-ink-secondary">
            This lesson has no video. Read the notes below.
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
        {navigation.nextLessonId && (
          <Link
            className="btn-ghost ml-auto !py-2.5"
            href={`/learn/${courseId}/${navigation.nextLessonId}`}
          >
            Next lesson
          </Link>
        )}
      </div>

      {lesson.body && (
        <div className="mt-6 whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
          {lesson.body}
        </div>
      )}

      {lesson.resources.length > 0 && (
        <div className="mt-6">
          <h2 className="text-sm font-semibold">Resources</h2>
          <ul className="mt-2 space-y-1 text-sm text-ink-secondary">
            {lesson.resources.map((resource) => (
              <li key={resource.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  {resource.name}
                  {resource.sizeBytes ? ` · ${formatBytes(resource.sizeBytes)}` : ''}
                </span>
                <ResourceDownload courseId={courseId} resourceId={resource.id} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
