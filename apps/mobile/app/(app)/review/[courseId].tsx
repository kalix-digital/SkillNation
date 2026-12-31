import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ApiError, getCourseReviews, saveCourseReview, updateCourseReview } from '../../../lib/api';
import { ErrorNote, Field, PrimaryButton, Screen, styles as ui } from '../../../components/ui';
import { colors } from '../../../lib/theme';

const STAR_VALUES = [1, 2, 3, 4, 5];

export default function ReviewScreen() {
  const router = useRouter();
  const { courseId, slug } = useLocalSearchParams<{ courseId: string; slug?: string }>();
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState('');
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!slug) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const page = await getCourseReviews(slug);
      const mine = page.reviews.find((review) => review.isMine);
      if (mine) {
        setReviewId(mine.id);
        setRating(mine.rating);
        setBody(mine.body ?? '');
      }
    } catch {
      // A missing review list must not stop the learner writing a new review.
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit() {
    if (!courseId) return;
    setError(null);
    if (rating < 1) {
      setError('Choose a rating from 1 to 5 stars.');
      return;
    }
    setBusy(true);
    try {
      if (reviewId) {
        await updateCourseReview(reviewId, { rating, body });
      } else {
        await saveCourseReview(courseId, { rating, body });
      }
      if (slug) router.replace(`/course/${slug}`);
      else router.back();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot save your review.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <ScrollView contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => router.back()} accessibilityRole="button">
            <Text style={ui.link}>Back</Text>
          </Pressable>

          <View style={styles.header}>
            <Text style={ui.heading}>{reviewId ? 'Edit your review' : 'Write a review'}</Text>
            <Text style={ui.subheading}>
              Share your experience to help other learners choose the right course.
            </Text>
          </View>

          {loading ? (
            <ActivityIndicator color={colors.ember} style={styles.loader} />
          ) : (
            <>
              <ErrorNote message={error} />
              <View style={ui.card}>
                <Text style={ui.cardTitle}>Your rating</Text>
                <View style={styles.stars}>
                  {STAR_VALUES.map((value) => (
                    <Pressable
                      key={value}
                      onPress={() => setRating(value)}
                      accessibilityRole="button"
                      accessibilityLabel={`${value} star${value === 1 ? '' : 's'}`}
                      hitSlop={8}
                    >
                      <Text style={[styles.star, value <= rating ? styles.starOn : null]}>★</Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={ui.meta}>{rating > 0 ? `${rating} of 5 stars` : 'No rating yet'}</Text>
              </View>

              <Field
                label="Your review (optional)"
                value={body}
                onChangeText={setBody}
                multiline
                maxLength={2000}
                placeholder="What did you learn? Who is this course for?"
              />

              <PrimaryButton
                title={reviewId ? 'Update review' : 'Publish review'}
                onPress={submit}
                loading={busy}
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { gap: 6, marginTop: 4 },
  loader: { marginVertical: 40 },
  stars: { flexDirection: 'row', gap: 8, marginTop: 4 },
  star: { color: colors.textMuted, fontSize: 32, lineHeight: 36 },
  starOn: { color: '#FBBF24' },
});
