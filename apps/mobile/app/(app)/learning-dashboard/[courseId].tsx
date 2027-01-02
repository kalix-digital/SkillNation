import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EmptyState, ErrorNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../components/ui';
import { ApiError, getCourse, listEnrolments } from '../../../lib/api';
import { colors, formatMinutes } from '../../../lib/theme';
import type { EnrolmentSummary } from '../../../lib/types';

/** Course Learning Dashboard (page 52). */
export default function LearningDashboardScreen() {
  const router = useRouter();
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  const [enrolment, setEnrolment] = useState<EnrolmentSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    try {
      const items = await listEnrolments(100);
      const found = items.find((item) => item.courseId === courseId) ?? null;
      setEnrolment(found);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load this course.');
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        <Text style={ui.heading}>Learning Dashboard</Text>
        {loading ? (
          <ActivityIndicator color={colors.ember} style={{ marginVertical: 40 }} />
        ) : error ? (
          <ErrorNote message={error} />
        ) : !enrolment ? (
          <EmptyState icon="school-outline" title="Not enrolled" text="Enrol in this course to start learning." actionLabel="View Course" onAction={() => router.back()} />
        ) : (
          <>
            <Text style={ui.subheading}>{enrolment.title}</Text>
            <View style={ui.card}>
              <Text style={ui.cardTitle}>Progress</Text>
              <Text style={styles.big}>{enrolment.progress.percent}%</Text>
              <Text style={ui.meta}>
                {enrolment.progress.completedLessons} of {enrolment.progress.totalLessons} lessons complete
              </Text>
            </View>
            {enrolment.nextLesson ? (
              <PrimaryButton
                title="Continue Learning"
                icon="play"
                onPress={() => router.push(`/learn/${courseId}/${enrolment.nextLesson!.id}`)}
              />
            ) : (
              <PrimaryButton title="View Curriculum" variant="secondary" onPress={() => router.push(`/course/${enrolment.slug}`)} />
            )}
            <View style={styles.row}>
              <Pressable style={styles.link} onPress={() => router.push(`/learn/${courseId}/${enrolment.nextLesson?.id ?? ''}`)} accessibilityRole="button">
                <Ionicons name="play-circle-outline" size={18} color={colors.violet} />
                <Text style={styles.linkText}>Lesson Player</Text>
              </Pressable>
              <Pressable style={styles.link} onPress={() => router.push(`/course-progress/${courseId}`)} accessibilityRole="button">
                <Ionicons name="stats-chart-outline" size={18} color={colors.violet} />
                <Text style={styles.linkText}>Progress</Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  big: { color: colors.ember, fontSize: 34, fontWeight: '800' },
  row: { flexDirection: 'row', gap: 10 },
  link: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.raised, borderColor: colors.lineSoft, borderWidth: 1, borderRadius: 14, paddingVertical: 12, justifyContent: 'center' },
  linkText: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
});
