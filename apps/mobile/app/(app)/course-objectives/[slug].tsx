import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EmptyState, ErrorNote, PageHeader, Screen, styles as ui } from '../../../components/ui';
import { ApiError, getCourse } from '../../../lib/api';
import { colors } from '../../../lib/theme';
import type { CourseDetail } from '../../../lib/types';

/** Course Learning Objectives (page 46). */
export default function CourseObjectivesScreen() {
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    try {
      setCourse(await getCourse(slug));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load this course.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        <Text style={ui.heading}>Learning Objectives</Text>
        {loading ? (
          <ActivityIndicator color={colors.ember} style={{ marginVertical: 40 }} />
        ) : error ? (
          <ErrorNote message={error} />
        ) : course ? (
          <>
            <Text style={ui.subheading}>{course.title}</Text>
            {course.outcomes.length === 0 ? (
              <EmptyState icon="bulb-outline" title="No objectives listed" text="The course outcomes are not published yet." />
            ) : (
              <View style={ui.card}>
                {course.outcomes.map((item) => (
                  <View key={item} style={styles.row}>
                    <Ionicons name="checkmark-circle" size={16} color={colors.success} style={{ marginTop: 2 }} />
                    <Text style={ui.cardText}>{item}</Text>
                  </View>
                ))}
              </View>
            )}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 4 },
});
