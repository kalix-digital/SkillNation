import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CourseArt } from '../../components/course-art';
import { EmptyState, ErrorNote, PageHeader, PrimaryButton, ProgressBar, Screen, styles as ui } from '../../components/ui';
import { ApiError, listEnrolments } from '../../lib/api';
import { colors, formatMinutes } from '../../lib/theme';
import type { EnrolmentSummary } from '../../lib/types';

/** Continue Learning (mockup page 31): in-progress courses, newest activity first. */
export default function ContinueLearningScreen() {
  const router = useRouter();
  const [items, setItems] = useState<EnrolmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setItems(await listEnrolments(60));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load your courses.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const list = items
    .filter((item) => item.status === 'active' && item.progress.percent < 100)
    .sort((a, b) => Date.parse(b.lastActivityAt ?? b.enrolledAt) - Date.parse(a.lastActivityAt ?? a.enrolledAt));

  function open(item: EnrolmentSummary): void {
    if (item.nextLesson) router.push(`/learn/${item.courseId}/${item.nextLesson.id}`);
    else router.push(`/learning-dashboard/${item.courseId}`);
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        <View style={styles.hero}>
          <Text style={styles.title}>
            Continue <Text style={styles.accent}>Learning</Text>
          </Text>
          <Text style={ui.subheading}>Pick up where you left off and keep building your skills.</Text>
        </View>

        <ErrorNote message={error} />
        {loading ? (
          <ActivityIndicator color={colors.ember} style={styles.loader} />
        ) : list.length === 0 && !error ? (
          <EmptyState
            icon="play-circle-outline"
            title="Nothing in progress"
            text="Start a course and your next lesson shows here."
            actionLabel="Explore Courses"
            onAction={() => router.push('/explore')}
          />
        ) : (
          list.map((item) => (
            <Pressable key={item.courseId} style={styles.card} onPress={() => router.push(`/learning-dashboard/${item.courseId}`)} accessibilityRole="button">
              <View style={styles.top}>
                <CourseArt
                  title={item.title}
                  height={86}
                  style={styles.art}
                  badge={item.progress.percent > 0 ? 'In Progress' : 'Not Started'}
                  badgeTone="purple"
                />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={ui.meta} numberOfLines={1}>
                    {item.instructorName ?? item.category.name}
                    {item.durationMinutes ? ` · ${formatMinutes(item.durationMinutes)}` : ''}
                  </Text>
                  <View style={styles.progressRow}>
                    <View style={{ flex: 1 }}>
                      <ProgressBar percent={item.progress.percent} height={6} />
                    </View>
                    <Text style={styles.percent}>{item.progress.percent}%</Text>
                  </View>
                  <Text style={ui.meta}>
                    {item.progress.completedLessons} of {item.progress.totalLessons} lessons
                  </Text>
                </View>
              </View>
              {item.nextLesson ? (
                <Text style={styles.next} numberOfLines={1}>
                  Next: {item.nextLesson.title}
                </Text>
              ) : null}
              <PrimaryButton title="Continue Learning" icon="play" onPress={() => open(item)} />
            </Pressable>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: 44, gap: 14 },
  hero: { gap: 6, marginTop: 2 },
  title: { color: colors.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.8 },
  accent: { color: colors.ember },
  loader: { marginVertical: 30 },
  card: {
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 22,
    padding: 14,
    gap: 12,
  },
  top: { flexDirection: 'row', gap: 12 },
  art: { width: 96 },
  cardTitle: { color: colors.text, fontSize: 15.5, fontWeight: '800', lineHeight: 20 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  percent: { color: colors.text, fontSize: 12, fontWeight: '800' },
  next: { color: colors.textSecondary, fontSize: 12.5, fontWeight: '600' },
});
