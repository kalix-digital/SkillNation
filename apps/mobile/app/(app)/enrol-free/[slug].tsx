import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../components/ui';
import { ApiError, enrol, getCourse } from '../../../lib/api';
import { colors } from '../../../lib/theme';
import type { CourseDetail } from '../../../lib/types';

/** Free Course Enrollment (page 47). */
export default function EnrolFreeScreen() {
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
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

  async function handleEnrol() {
    if (!slug) return;
    setBusy(true);
    setError(null);
    try {
      await enrol(slug);
      router.replace({ pathname: '/enrolment-confirmation', params: { slug, title: course?.title ?? '' } });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot enrol in this course.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        <Text style={ui.heading}>Free Enrollment</Text>
        {loading ? (
          <ActivityIndicator color={colors.ember} style={{ marginVertical: 40 }} />
        ) : error ? (
          <ErrorNote message={error} />
        ) : course ? (
          <>
            <Text style={ui.subheading}>{course.title}</Text>
            <View style={ui.card}>
              <Text style={ui.cardTitle}>Price</Text>
              <Text style={styles.price}>Free</Text>
              <Text style={ui.cardText}>You can enrol in this course at no cost.</Text>
            </View>
            <PrimaryButton title="Enrol for Free" icon="arrow-forward" onPress={handleEnrol} loading={busy} />
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  price: { color: colors.success, fontSize: 24, fontWeight: '800' },
});
