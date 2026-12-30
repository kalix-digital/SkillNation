import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  ApiError,
  completeLesson,
  getLesson,
  listEnrolments,
  saveLessonPosition,
} from '../../../../lib/api';
import type { EnrolmentSummary, LessonPayload, Progress } from '../../../../lib/types';
import { ErrorNote, PrimaryButton, Screen, styles as ui } from '../../../../components/ui';
import { LessonBody } from '../../../../components/lesson-body';
import { LessonMedia } from '../../../../components/lesson-media';
import { colors } from '../../../../lib/theme';

function typeLabel(type: string): string {
  if (!type) return 'Lesson';
  return type.charAt(0).toUpperCase() + type.slice(1);
}

function formatDuration(seconds: number | null): string {
  if (!seconds) return '';
  const minutes = Math.round(seconds / 60);
  return minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`;
}

export default function LessonScreen() {
  const router = useRouter();
  const { courseId, lessonId } = useLocalSearchParams<{ courseId: string; lessonId: string }>();
  const [payload, setPayload] = useState<LessonPayload | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [entitled, setEntitled] = useState(false);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [completeError, setCompleteError] = useState<string | null>(null);
  const [completing, setCompleting] = useState(false);

  const load = useCallback(async () => {
    if (!courseId || !lessonId) return;
    setLoading(true);
    setError(null);
    setCompleteError(null);
    try {
      const [lessonData, enrolments] = await Promise.all([
        getLesson(courseId, lessonId),
        listEnrolments(50).catch(() => [] as EnrolmentSummary[]),
      ]);
      setPayload(lessonData);
      setDone(lessonData.progress.completed);
      const match = enrolments.find((item) => item.courseId === courseId && item.status !== 'cancelled');
      setEntitled(Boolean(match));
      setProgress(match ? match.progress : null);
    } catch (err) {
      setPayload(null);
      setError(err instanceof ApiError ? err.message : 'Cannot load this lesson.');
    } finally {
      setLoading(false);
    }
  }, [courseId, lessonId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleComplete() {
    if (!courseId || !lessonId || done) return;
    setCompleteError(null);
    setCompleting(true);
    try {
      const update = await completeLesson(courseId, lessonId);
      setDone(true);
      setProgress(update.progress);
    } catch (err) {
      setCompleteError(err instanceof ApiError ? err.message : 'Cannot save your progress.');
    } finally {
      setCompleting(false);
    }
  }

  // SN-DEC-078: the video player saves the position every 15 seconds and auto-completes at 95%.
  const handleSavePosition = useCallback(
    (seconds: number) => {
      if (!courseId || !lessonId) return;
      saveLessonPosition(courseId, lessonId, seconds).catch(() => {
        // A failed position save must not stop playback; the next tick tries again.
      });
    },
    [courseId, lessonId],
  );

  const handleAutoComplete = useCallback(async (): Promise<boolean> => {
    if (!courseId || !lessonId) return false;
    try {
      const update = await completeLesson(courseId, lessonId);
      setDone(true);
      setProgress(update.progress);
      return true;
    } catch (err) {
      setCompleteError(err instanceof ApiError ? err.message : 'Cannot save your progress.');
      return false;
    }
  }, [courseId, lessonId]);

  const lesson = payload?.lesson;
  const navigation = payload?.navigation;
  const percent = progress ? Math.min(100, Math.max(0, progress.percent)) : 0;

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content}>
        <Pressable onPress={() => router.back()} accessibilityRole="button">
          <Text style={ui.link}>Back</Text>
        </Pressable>

        {loading ? (
          <ActivityIndicator color={colors.ember} style={styles.loader} />
        ) : error ? (
          <>
            <ErrorNote message={error} />
            <PrimaryButton title="Try again" variant="secondary" onPress={() => void load()} />
          </>
        ) : lesson ? (
          <>
            <View style={styles.header}>
              <View style={ui.row}>
                <Text style={styles.type}>{typeLabel(lesson.type)}</Text>
                {lesson.durationSeconds ? (
                  <Text style={ui.meta}>· {formatDuration(lesson.durationSeconds)}</Text>
                ) : null}
              </View>
              <Text style={ui.heading}>{lesson.title}</Text>
            </View>

            {lesson.media ? (
              <LessonMedia
                key={lesson.id}
                title={lesson.title}
                media={lesson.media}
                initialPositionSeconds={payload?.progress.positionSeconds ?? 0}
                entitled={entitled}
                completed={done}
                onSavePosition={handleSavePosition}
                onAutoComplete={handleAutoComplete}
              />
            ) : lesson.imageUrl ? (
              <Image
                source={{ uri: lesson.imageUrl }}
                style={styles.image}
                resizeMode="cover"
                accessibilityLabel={lesson.title}
              />
            ) : null}

            <View style={ui.card}>
              <LessonBody body={lesson.body} />
            </View>

            {progress ? (
              <View style={ui.card}>
                <Text style={ui.cardTitle}>Course progress</Text>
                <Text style={ui.cardText}>
                  {progress.completedLessons} of {progress.totalLessons} lessons · {progress.percent}%
                </Text>
                <View style={ui.progressTrack}>
                  <View style={[ui.progressFill, { width: `${percent}%` }]} />
                </View>
              </View>
            ) : (
              <View style={ui.card}>
                <Text style={ui.cardTitle}>Course progress</Text>
                <Text style={ui.cardText}>
                  Enrol in this course to mark lessons complete and keep your progress.
                </Text>
              </View>
            )}

            <ErrorNote message={completeError} />
            {entitled ? (
              done ? (
                <View style={styles.doneNote}>
                  <Text style={styles.doneText}>Lesson completed.</Text>
                </View>
              ) : (
                <PrimaryButton title="Mark complete" onPress={handleComplete} loading={completing} />
              )
            ) : null}

            <View style={styles.navRow}>
              {navigation?.previousLessonId ? (
                <View style={styles.navButton}>
                  <PrimaryButton
                    title="Previous lesson"
                    variant="secondary"
                    onPress={() => router.replace(`/learn/${courseId}/${navigation.previousLessonId}`)}
                  />
                </View>
              ) : null}
              {navigation?.nextLessonId ? (
                <View style={styles.navButton}>
                  <PrimaryButton
                    title="Next lesson"
                    onPress={() => router.replace(`/learn/${courseId}/${navigation.nextLessonId}`)}
                  />
                </View>
              ) : null}
            </View>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: 6, marginTop: 4 },
  type: { color: colors.violet, fontSize: 13, fontWeight: '700' },
  loader: { marginVertical: 40 },
  image: { width: '100%', height: 200, borderRadius: 16, backgroundColor: colors.raised },
  doneNote: {
    backgroundColor: 'rgba(52,211,153,0.12)',
    borderColor: 'rgba(52,211,153,0.4)',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  doneText: { color: colors.success, fontSize: 13, fontWeight: '600' },
  navRow: { flexDirection: 'row', gap: 10 },
  navButton: { flex: 1 },
});
