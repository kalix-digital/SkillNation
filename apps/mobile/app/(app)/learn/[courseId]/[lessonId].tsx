import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState, type ComponentProps } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Logo, RoundButton } from '../../../../components/brand';
import { ErrorNote, PrimaryButton, ProgressBar, Screen, styles as ui } from '../../../../components/ui';
import { LessonBody } from '../../../../components/lesson-body';
import { LessonMedia } from '../../../../components/lesson-media';
import { ApiError, completeLesson, getLesson, listEnrolments, saveLessonPosition } from '../../../../lib/api';
import { colors, formatSeconds, gradients } from '../../../../lib/theme';
import type { EnrolmentSummary, LessonPayload, Progress } from '../../../../lib/types';

const LESSON_ICONS: Record<string, ComponentProps<typeof Ionicons>['name']> = {
  video: 'videocam-outline',
  text: 'document-text-outline',
  mixed: 'reader-outline',
  quiz: 'help-buoy-outline',
  resource: 'folder-open-outline',
  audio: 'headset-outline',
};

function typeLabel(type: string): string {
  if (!type) return 'Lesson';
  return type.charAt(0).toUpperCase() + type.slice(1);
}

/** Lesson view (mockup pages 52–61): media, reading body, progress, completion and navigation. */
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
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <RoundButton icon="arrow-back" label="Go back" onPress={() => router.back()} />
          <Logo size="sm" />
          {progress ? (
            <View style={styles.headerPercent}>
              <Text style={styles.headerPercentText}>{percent}%</Text>
            </View>
          ) : (
            <View style={{ width: 42 }} />
          )}
        </View>

        {progress ? (
          <View style={styles.headerProgress}>
            <ProgressBar percent={percent} height={6} />
          </View>
        ) : null}

        {loading ? (
          <ActivityIndicator color={colors.ember} style={styles.loader} />
        ) : error ? (
          <>
            <ErrorNote message={error} />
            <PrimaryButton title="Try Again" variant="secondary" onPress={() => void load()} />
          </>
        ) : lesson ? (
          <>
            {lesson.media ? (
              <View style={styles.playerCard}>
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
              </View>
            ) : lesson.imageUrl ? (
              <Image
                source={{ uri: lesson.imageUrl }}
                style={styles.image}
                resizeMode="cover"
                accessibilityLabel={lesson.title}
              />
            ) : null}

            <View style={styles.header}>
              <View style={styles.typeRow}>
                <View style={styles.typePill}>
                  <Ionicons
                    name={LESSON_ICONS[lesson.type] ?? 'book-outline'}
                    size={13}
                    color={colors.violet}
                  />
                  <Text style={styles.type}>{typeLabel(lesson.type)}</Text>
                </View>
                {lesson.durationSeconds ? (
                  <View style={styles.typePill}>
                    <Ionicons name="time-outline" size={13} color={colors.violet} />
                    <Text style={styles.type}>{formatSeconds(lesson.durationSeconds)}</Text>
                  </View>
                ) : null}
                {done ? (
                  <View style={[styles.typePill, styles.typePillDone]}>
                    <Ionicons name="checkmark-circle" size={13} color={colors.success} />
                    <Text style={[styles.type, { color: colors.success }]}>Completed</Text>
                  </View>
                ) : null}
              </View>
              <Text style={ui.heading}>{lesson.title}</Text>
            </View>

            <View style={ui.card}>
              <LessonBody body={lesson.body} />
            </View>

            {progress ? (
              <LinearGradient colors={gradients.card} style={styles.progressCard}>
                <View style={styles.progressHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={ui.cardTitle}>Course Progress</Text>
                    <Text style={ui.meta}>
                      {progress.completedLessons} of {progress.totalLessons} lessons complete
                    </Text>
                  </View>
                  <Text style={styles.progressPercent}>{percent}%</Text>
                </View>
                <ProgressBar percent={percent} />
              </LinearGradient>
            ) : (
              <View style={ui.card}>
                <Text style={ui.cardTitle}>Course Progress</Text>
                <Text style={ui.cardText}>
                  Enrol in this course to mark lessons complete and keep your progress.
                </Text>
              </View>
            )}

            <ErrorNote message={completeError} />
            {entitled ? (
              done ? (
                <View style={styles.doneNote}>
                  <Ionicons name="trophy" size={22} color={colors.gold} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.doneTitle}>Lesson Completed</Text>
                    <Text style={styles.doneText}>Great work. Continue to the next lesson.</Text>
                  </View>
                </View>
              ) : (
                <PrimaryButton
                  title="Mark as Complete"
                  icon="checkmark-circle-outline"
                  onPress={handleComplete}
                  loading={completing}
                />
              )
            ) : null}

            <View style={styles.navRow}>
              {navigation?.previousLessonId ? (
                <View style={styles.navButton}>
                  <PrimaryButton
                    title="Previous"
                    icon="arrow-back"
                    variant="secondary"
                    onPress={() => router.replace(`/learn/${courseId}/${navigation.previousLessonId}`)}
                  />
                </View>
              ) : null}
              {navigation?.nextLessonId ? (
                <View style={styles.navButton}>
                  <PrimaryButton
                    title="Next Lesson"
                    icon="arrow-forward"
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
  content: { padding: 18, paddingBottom: 48, gap: 14 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerPercent: {
    minWidth: 42,
    height: 42,
    paddingHorizontal: 8,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerPercentText: { color: colors.violet, fontSize: 12.5, fontWeight: '800' },
  headerProgress: { marginTop: -4 },
  loader: { marginVertical: 60 },
  playerCard: { borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: colors.lineSoft },
  image: { width: '100%', height: 210, borderRadius: 20, backgroundColor: colors.raised },
  header: { gap: 8, marginTop: 2 },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(167,139,250,0.12)',
    borderColor: 'rgba(167,139,250,0.3)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  typePillDone: { backgroundColor: 'rgba(52,211,153,0.12)', borderColor: 'rgba(52,211,153,0.35)' },
  type: { color: colors.violet, fontSize: 11.5, fontWeight: '800' },
  progressCard: { borderRadius: 20, borderWidth: 1, borderColor: colors.lineSoft, padding: 16, gap: 10 },
  progressHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  progressPercent: { color: colors.text, fontSize: 22, fontWeight: '800' },
  doneNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(52,211,153,0.10)',
    borderColor: 'rgba(52,211,153,0.4)',
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
  },
  doneTitle: { color: colors.success, fontSize: 15, fontWeight: '800' },
  doneText: { color: colors.textSecondary, fontSize: 12.5, marginTop: 2 },
  navRow: { flexDirection: 'row', gap: 10 },
  navButton: { flex: 1 },
});
