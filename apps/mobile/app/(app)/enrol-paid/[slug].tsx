import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorNote, InfoNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../components/ui';
import { ApiError, getCourse } from '../../../lib/api';
import { colors } from '../../../lib/theme';
import type { CourseDetail } from '../../../lib/types';

/** Paid Course Enrollment (page 48). Payments are completed on the ednori website. */
export default function EnrolPaidScreen() {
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
        <Text style={ui.heading}>Paid Enrollment</Text>
        {loading ? (
          <ActivityIndicator color={colors.ember} style={{ marginVertical: 40 }} />
        ) : error ? (
          <ErrorNote message={error} />
        ) : course ? (
          <>
            <Text style={ui.subheading}>{course.title}</Text>
            <View style={ui.card}>
              <Text style={ui.cardTitle}>Price</Text>
              <Text style={styles.price}>
                {course.price.currency === 'NGN' ? '₦' : course.price.currency + ' '}
                {(course.price.amount / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}
              </Text>
            </View>
            <InfoNote text="Paid checkout is completed on the ednori website. Sign in there with the same account, then the course appears in My Courses here." />
            <PrimaryButton title="Open Course Page" onPress={() => router.push(`/course/${course.slug}`)} />
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  price: { color: colors.ember, fontSize: 24, fontWeight: '800' },
});
