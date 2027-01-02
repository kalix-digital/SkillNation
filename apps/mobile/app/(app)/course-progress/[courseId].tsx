import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EmptyState, ErrorNote, PageHeader, ProgressBar, Screen, styles as ui } from '../../../components/ui';
import { ApiError, listEnrolments } from '../../../lib/api';
import { colors } from '../../../lib/theme';
import type { EnrolmentSummary } from '../../../lib/types';

/** Course Progress (page 61). */
export default function CourseProgressScreen() {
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
      setEnrolment(items.find((item) => item.courseId === courseId) ?? null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load progress.');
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
        <Text style={ui.heading}>Course Progress</Text>
        {loading ? (
          <ActivityIndicator color={colors.ember} style={{ marginVertical: 40 }} />
        ) : error ? (
          <ErrorNote message={error} />
        ) : !enrolment ? (
          <EmptyState icon="stats-chart-outline" title="Not enrolled" text="Enrol in this course to track progress." />
        ) : (
          <>
            <Text style={ui.subheading}>{enrolment.title}</Text>
            <View style={ui.card}>
              <Text style={styles.big}>{enrolment.progress.percent}%</Text>
              <Text style={ui.meta}>{enrolment.progress.completedLessons} of {enrolment.progress.totalLessons} lessons</Text>
              <ProgressBar percent={enrolment.progress.percent} />
            </View>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  big: { color: colors.ember, fontSize: 34, fontWeight: '800' },
});
