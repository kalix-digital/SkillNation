import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import type { LessonMedia as LessonMediaData } from '../lib/types';
import { colors } from '../lib/theme';

/**
 * Lesson video playback on mobile (SN-MOB-001 §9, SN-DEC-077, SN-DEC-078).
 *
 * - YouTube lessons (free and preview, SN-ADR-009) play in a WebView that embeds the
 *   privacy-enhanced youtube-nocookie host through the YouTube IFrame API. The video id is read
 *   from the lesson payload's playbackUrl and the host is fixed here.
 * - Protected lessons (signed URL from the gated lesson read) play in the native expo-video
 *   player with the device's own controls.
 * - Like the web player (SN-UIS-001 s5.2), the playback position is saved every 15 seconds and
 *   the lesson auto-completes at 95% watched. Both actions are skipped when the learner has no
 *   entitlement; the server still gates every call.
 */

const YOUTUBE_HOST = 'https://www.youtube-nocookie.com';
const SAVE_INTERVAL_MS = 15_000;
const COMPLETE_RATIO = 0.95;

function jsonForScript(value: string): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

/** Reads the video id from an embed URL. Returns null for anything that is not an id. */
function youtubeVideoId(playbackUrl: string): string | null {
  let id: string | null = null;
  try {
    const segments = new URL(playbackUrl).pathname.split('/').filter(Boolean);
    id = segments[segments.length - 1] ?? null;
  } catch {
    const match = /\/embed\/([^/?#]+)/.exec(playbackUrl);
    id = match?.[1] ?? null;
  }
  if (!id || !/^[A-Za-z0-9_-]+$/.test(id)) return null;
  return id;
}

type TimeHandler = (current: number, duration: number) => void;

function YouTubeVideo({
  title,
  videoId,
  startSeconds,
  onTime,
}: {
  title: string;
  videoId: string;
  startSeconds: number;
  onTime: TimeHandler;
}) {
  const html = `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>
html, body { margin: 0; padding: 0; height: 100%; background: #000; overflow: hidden; }
#player { position: absolute; inset: 0; width: 100%; height: 100%; }
</style>
</head>
<body>
<div id="player"></div>
<script>
(function () {
  var player = null;
  var lastCurrent = -1;
  var lastDuration = -1;
  function postTime() {
    if (!player || typeof player.getCurrentTime !== 'function') return;
    var current = player.getCurrentTime() || 0;
    var duration = player.getDuration() || 0;
    if (current === lastCurrent && duration === lastDuration) return;
    lastCurrent = current;
    lastDuration = duration;
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'time', current: current, duration: duration }));
    }
  }
  window.onYouTubeIframeAPIReady = function () {
    player = new YT.Player('player', {
      videoId: ${jsonForScript(videoId)},
      host: '${YOUTUBE_HOST}',
      playerVars: {
        rel: 0,
        modestbranding: 1,
        cc_load_policy: 1,
        playsinline: 1,
        start: ${Math.max(0, Math.floor(startSeconds))},
        origin: '${YOUTUBE_HOST}'
      },
      events: {
        onReady: function () {
          try {
            player.getIframe().setAttribute('title', ${jsonForScript(`Video: ${title}`)});
          } catch (error) {}
        }
      }
    });
    setInterval(postTime, 1000);
  };
  var tag = document.createElement('script');
  tag.src = 'https://www.youtube.com/iframe_api';
  document.head.appendChild(tag);
})();
</script>
</body>
</html>`;

  const onMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const data = JSON.parse(event.nativeEvent.data) as {
          type?: string;
          current?: number;
          duration?: number;
        };
        if (data.type === 'time' && typeof data.current === 'number' && typeof data.duration === 'number') {
          onTime(data.current, data.duration);
        }
      } catch {
        // Ignore messages that are not playback time updates.
      }
    },
    [onTime],
  );

  return (
    <View style={styles.frame}>
      <WebView
        source={{ html, baseUrl: YOUTUBE_HOST }}
        style={styles.webview}
        allowsInlineMediaPlayback
        allowsFullscreenVideo
        mediaPlaybackRequiresUserAction={false}
        scrollEnabled={false}
        onMessage={onMessage}
        accessibilityLabel={`Video: ${title}`}
      />
    </View>
  );
}

function ProtectedVideo({
  title,
  playbackUrl,
  startSeconds,
  onTime,
}: {
  title: string;
  playbackUrl: string;
  startSeconds: number;
  onTime: TimeHandler;
}) {
  const player = useVideoPlayer(playbackUrl, (instance) => {
    instance.loop = false;
    if (startSeconds > 0) instance.currentTime = startSeconds;
  });

  useEffect(() => {
    const timer = setInterval(() => {
      const current = player.currentTime || 0;
      const duration = player.duration || 0;
      if (current > 0 || duration > 0) onTime(current, duration);
    }, 1000);
    return () => clearInterval(timer);
  }, [player, onTime]);

  return (
    <View style={styles.frame}>
      <VideoView
        player={player}
        style={styles.video}
        nativeControls
        contentFit="contain"
        accessibilityLabel={`Video: ${title}`}
      />
    </View>
  );
}

export function LessonMedia({
  title,
  media,
  initialPositionSeconds,
  entitled,
  completed,
  onSavePosition,
  onAutoComplete,
}: {
  title: string;
  media: LessonMediaData;
  initialPositionSeconds: number;
  entitled: boolean;
  completed: boolean;
  onSavePosition: (seconds: number) => void;
  onAutoComplete: () => Promise<boolean>;
}) {
  const timeRef = useRef({ current: 0, duration: 0 });
  const completedRef = useRef(completed);
  const completingRef = useRef(false);
  const saveRef = useRef(onSavePosition);
  const completeRef = useRef(onAutoComplete);

  completedRef.current = completed;
  saveRef.current = onSavePosition;
  completeRef.current = onAutoComplete;

  const onTime = useCallback<TimeHandler>((current, duration) => {
    timeRef.current = { current, duration };
  }, []);

  useEffect(() => {
    if (!entitled) return;
    const timer = setInterval(() => {
      const { current, duration } = timeRef.current;
      if (current > 0) saveRef.current(Math.floor(current));
      if (
        duration > 0 &&
        current / duration >= COMPLETE_RATIO &&
        !completedRef.current &&
        !completingRef.current
      ) {
        completingRef.current = true;
        void completeRef
          .current()
          .then((ok) => {
            completingRef.current = false;
            if (ok) completedRef.current = true;
          })
          .catch(() => {
            completingRef.current = false;
          });
      }
    }, SAVE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [entitled]);

  const startSeconds = Math.max(0, Math.floor(initialPositionSeconds || 0));

  if (media.provider === 'youtube') {
    const videoId = youtubeVideoId(media.playbackUrl);
    if (!videoId) {
      return (
        <View style={styles.frame}>
          <View style={styles.fallback}>
            <Text style={styles.fallbackText}>This video cannot be played in the app.</Text>
          </View>
        </View>
      );
    }
    return (
      <YouTubeVideo title={title} videoId={videoId} startSeconds={startSeconds} onTime={onTime} />
    );
  }
  return (
    <ProtectedVideo
      title={title}
      playbackUrl={media.playbackUrl}
      startSeconds={startSeconds}
      onTime={onTime}
    />
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#000000',
  },
  webview: { flex: 1, backgroundColor: '#000000' },
  video: { flex: 1, backgroundColor: '#000000' },
  fallback: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  fallbackText: { color: colors.textSecondary, fontSize: 13, textAlign: 'center' },
});
