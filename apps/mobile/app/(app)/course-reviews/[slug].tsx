import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EmptyState, ErrorNote, PageHeader, Screen, styles as ui } from '../../../components/ui';
import { ApiError, getCourseReviews } from '../../../lib/api';
import { colors } from '../../../lib/theme';
import type { CourseReviewPage } from '../../../lib/types';

/** Course Reviews and Ratings (page 44). */
export default function CourseReviewsScreen() {
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [page, setPage] = useState<CourseReviewPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    try {
      setPage(await getCourseReviews(slug));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load reviews.');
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
        <Text style={ui.heading}>Reviews</Text>
        <Text style={ui.subheading}>{slug}</Text>
        {loading ? (
          <ActivityIndicator color={colors.ember} style={{ marginVertical: 40 }} />
        ) : error ? (
          <ErrorNote message={error} />
        ) : page ? (
          <>
            <View style={ui.card}>
              <Text style={ui.cardTitle}>Rating</Text>
              <Text style={styles.rating}>{page.summary.average.toFixed(1)} / 5</Text>
              <Text style={ui.meta}>{page.summary.reviewCount} reviews</Text>
            </View>
            {page.reviews.length === 0 ? (
              <EmptyState icon="chatbubbles-outline" title="No reviews yet" text="Be the first to review this course." />
            ) : (
              page.reviews.map((review) => (
                <View key={review.id} style={ui.card}>
                  <Text style={styles.author}>{review.authorName}{review.isMine ? ' (you)' : ''}</Text>
                  <Text style={styles.stars}>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</Text>
                  {review.body ? <Text style={ui.cardText}>{review.body}</Text> : null}
                </View>
              ))
            )}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  rating: { color: colors.text, fontSize: 34, fontWeight: '800' },
  author: { color: colors.text, fontSize: 14, fontWeight: '700' },
  stars: { color: colors.gold, fontSize: 14 },
});
