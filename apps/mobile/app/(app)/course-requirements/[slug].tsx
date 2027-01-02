import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EmptyState, ErrorNote, PageHeader, Screen, styles as ui } from '../../../components/ui';
import { ApiError, getCourse } from '../../../lib/api';
import { colors } from '../../../lib/theme';
import type { CourseDetail } from '../../../lib/types';

/** Course Requirements (page 45). */
export default function CourseRequirementsScreen() {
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
        <Text style={ui.heading}>Requirements</Text>
        {loading ? (
          <ActivityIndicator color={colors.ember} style={{ marginVertical: 40 }} />
        ) : error ? (
          <ErrorNote message={error} />
        ) : course ? (
          <>
            <Text style={ui.subheading}>{course.title}</Text>
            {course.requirements.length === 0 ? (
              <EmptyState icon="list-outline" title="No requirements listed" text="You can start this course right away." />
            ) : (
              <View style={ui.card}>
                {course.requirements.map((item) => (
                  <View key={item} style={styles.row}>
                    <View style={styles.dot} />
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
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.ember, marginTop: 7 },
});
