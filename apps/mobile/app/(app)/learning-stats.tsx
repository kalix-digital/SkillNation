import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EmptyState, ErrorNote, InfoNote, PageHeader, PrimaryButton, ProgressBar, Screen, SectionHead, StatCard, styles as ui } from '../../components/ui';
import { ApiError, listEnrolments } from '../../lib/api';
import { colors, formatLearningTime, gradients } from '../../lib/theme';
import type { EnrolmentSummary } from '../../lib/types';

/** Learning Statistics (mockup page 24). Figures come from the learner's own enrolments. */
export default function LearningStatsScreen() {
  const router = useRouter();
  const [items, setItems] = useState<EnrolmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setItems(await listEnrolments(60));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load your statistics.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const active = items.filter((item) => item.status !== 'cancelled');
  const completed = active.filter((item) => item.status === 'completed');
  const lessons = active.reduce((sum, item) => sum + item.progress.completedLessons, 0);
  const totalLessons = active.reduce((sum, item) => sum + item.progress.totalLessons, 0);
  const learnedSeconds = active.reduce((sum, item) => sum + (item.learnedSeconds ?? 0), 0);
  const overall = totalLessons > 0 ? Math.min(100, Math.round((lessons / totalLessons) * 100)) : 0;
  const top = [...active]
    .filter((item) => item.progress.percent > 0)
    .sort((a, b) => b.progress.percent - a.progress.percent)
    .slice(0, 4);

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load();
            }}
            tintColor={colors.ember}
          />
        }
      >
        <PageHeader />

        <View style={styles.hero}>
          <Text style={styles.title}>
            Learning <Text style={styles.accent}>Statistics</Text>
          </Text>
          <Text style={ui.subheading}>Track your learning activity and see your progress.</Text>
        </View>

        <ErrorNote message={error} />
        {loading ? (
          <ActivityIndicator color={colors.ember} style={styles.loader} />
        ) : (
          <>
            <View style={styles.statsRow}>
              <StatCard icon="book-outline" value={String(active.length)} label="Courses Enrolled" tint={colors.violet} />
              <StatCard icon="checkmark-circle-outline" value={String(completed.length)} label="Courses Completed" tint={colors.gold} />
            </View>
            <View style={styles.statsRow}>
              <StatCard icon="time-outline" value={formatLearningTime(learnedSeconds)} label="Learning Time" tint={colors.success} />
              <StatCard icon="stats-chart-outline" value={`${overall}%`} label="Overall Progress" tint={colors.violet} />
            </View>

            <LinearGradient colors={gradients.card} style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={ui.cardTitle}>Learning Progress</Text>
                <Text style={styles.percent}>{lessons} of {totalLessons} lessons</Text>
              </View>
              <ProgressBar percent={overall} height={10} />
              <Text style={ui.meta}>
                {items.length === 0
                  ? 'Enrol in a course to start tracking your progress.'
                  : `${completed.length} of ${active.length} enrolled courses complete.`}
              </Text>
            </LinearGradient>

            <SectionHead title="Top Courses by Progress" icon="trophy-outline" />
            {top.length === 0 && !error ? (
              <EmptyState
                icon="stats-chart-outline"
                title="No progress to show yet"
                text="Open a course and complete a lesson to see your progress here."
                actionLabel="Explore Courses"
                onAction={() => router.push('/explore')}
              />
            ) : (
              top.map((item) => (
                <View key={item.courseId} style={ui.card}>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.courseTitle, { flex: 1 }]} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.percent}>{item.progress.percent}%</Text>
                  </View>
                  <ProgressBar percent={item.progress.percent} height={6} />
                  <Text style={ui.meta}>
                    {item.progress.completedLessons} of {item.progress.totalLessons} lessons complete
                  </Text>
                </View>
              ))
            )}

            <InfoNote text="Weekly charts and learning insights need a server-side analytics endpoint. The totals above are calculated from your enrolments." />
            <PrimaryButton title="Continue Learning" icon="play" variant="secondary" onPress={() => router.push('/continue-learning')} />
          </>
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
  statsRow: { flexDirection: 'row', gap: 10 },
  card: { borderRadius: 20, borderWidth: 1, borderColor: colors.lineSoft, padding: 16, gap: 9 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  courseTitle: { color: colors.text, fontSize: 14.5, fontWeight: '800' },
  percent: { color: colors.text, fontSize: 14, fontWeight: '800' },
});
