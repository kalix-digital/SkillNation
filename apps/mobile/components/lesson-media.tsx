import { useVideoPlayer, VideoView } from 'expo-video';
import { StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { LessonMedia as LessonMediaData } from '../lib/types';
import { colors } from '../lib/theme';

/**
 * Lesson video playback (SN-MOB-001 §9, SN-DEC-077).
 *
 * - YouTube lessons (free and preview, SN-ADR-009) play in a WebView that embeds the
 *   privacy-enhanced youtube-nocookie host. The lesson payload's playbackUrl is already an
 *   embed URL on that host; the video id is read from it and the host is fixed here.
 * - Protected lessons (signed URL from the gated lesson read) play in the native expo-video
 *   player with the device's own controls.
 */

const YOUTUBE_HOST = 'https://www.youtube-nocookie.com';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Reads the video id from an embed URL and rebuilds it on the privacy-enhanced host. */
function youtubeEmbedUrl(playbackUrl: string): string | null {
  let id: string | null = null;
  try {
    const segments = new URL(playbackUrl).pathname.split('/').filter(Boolean);
    id = segments[segments.length - 1] ?? null;
  } catch {
    const match = /\/embed\/([^/?#]+)/.exec(playbackUrl);
    id = match?.[1] ?? null;
  }
  if (!id) return null;
  const params = new URLSearchParams({
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
    cc_load_policy: '1',
  });
  return `${YOUTUBE_HOST}/embed/${encodeURIComponent(id)}?${params.toString()}`;
}

function YouTubeVideo({ title, src }: { title: string; src: string }) {
  const html = `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>
html, body { margin: 0; padding: 0; height: 100%; background: #000; overflow: hidden; }
iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
</style>
</head>
<body>
<iframe src="${escapeHtml(src)}" title="${escapeHtml(`Video: ${title}`)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe>
</body>
</html>`;
  return (
    <View style={styles.frame}>
      <WebView
        source={{ html }}
        style={styles.webview}
        allowsInlineMediaPlayback
        allowsFullscreenVideo
        mediaPlaybackRequiresUserAction={false}
        scrollEnabled={false}
        accessibilityLabel={`Video: ${title}`}
      />
    </View>
  );
}

function ProtectedVideo({ title, playbackUrl }: { title: string; playbackUrl: string }) {
  const player = useVideoPlayer(playbackUrl, (instance) => {
    instance.loop = false;
  });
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

export function LessonMedia({ title, media }: { title: string; media: LessonMediaData }) {
  if (media.provider === 'youtube') {
    const src = youtubeEmbedUrl(media.playbackUrl);
    if (!src) {
      return (
        <View style={styles.frame}>
          <View style={styles.fallback}>
            <Text style={styles.fallbackText}>This video cannot be played in the app.</Text>
          </View>
        </View>
      );
    }
    return <YouTubeVideo title={title} src={src} />;
  }
  return <ProtectedVideo title={title} playbackUrl={media.playbackUrl} />;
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
