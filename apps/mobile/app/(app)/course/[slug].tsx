import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ApiError, enrol, getCourse, getCourseQuiz, getCourseReviews } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import type { CourseDetail, CourseReviewPage, StudentQuiz } from '../../../lib/types';
import { ErrorNote, PrimaryButton, Screen, styles as ui } from '../../../components/ui';
import { colors } from '../../../lib/theme';

function formatPrice(course: CourseDetail): string {
  if (course.accessType === 'free') return 'Free';
  const { amount, currency } = course.price;
  return `${currency} ${(amount / 100).toFixed(2)}`;
}

export default function CourseDetailScreen() {
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { session } = useAuth();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [reviews, setReviews] = useState<CourseReviewPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [enrolError, setEnrolError] = useState<string | null>(null);
  const [enrolling, setEnrolling] = useState(false);
  const [enrolled, setEnrolled] = useState(false);
  const [quiz, setQuiz] = useState<StudentQuiz | null>(null);

  const load = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    try {
      const [detail, reviewPage] = await Promise.all([
        getCourse(slug),
        getCourseReviews(slug).catch(() => null),
      ]);
      setCourse(detail);
      setReviews(reviewPage);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load this course.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  // SN-QZ-001 Phase 3: a signed-in learner who is enrolled sees the course quiz entry here.
  useEffect(() => {
    if (!course || !session) return;
    let active = true;
    getCourseQuiz(course.id)
      .then((item) => {
        if (active) setQuiz(item);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [course, session, enrolled]);

  async function handleEnrol() {
    if (!slug) return;
    setEnrolError(null);
    setEnrolling(true);
    try {
      await enrol(slug);
      setEnrolled(true);
    } catch (err) {
      setEnrolError(err instanceof ApiError ? err.message : 'Cannot enrol in this course.');
    } finally {
      setEnrolling(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content}>
        <Pressable onPress={() => router.back()} accessibilityRole="button">
          <Text style={ui.link}>Back</Text>
        </Pressable>

        {loading ? (
          <ActivityIndicator color={colors.ember} style={styles.loader} />
        ) : error ? (
          <>
            <ErrorNote message={error} />
            <PrimaryButton title="Try again" variant="secondary" onPress={() => void load()} />
          </>
        ) : course ? (
          <>
            <View style={styles.header}>
              <View style={ui.row}>
                <Text style={styles.category}>{course.category.name}</Text>
                <Text style={ui.meta}>· {course.level}</Text>
                <Text style={ui.meta}>· {course.accessType === 'free' ? 'Free' : 'Paid'}</Text>
              </View>
              <Text style={ui.heading}>{course.title}</Text>
              {course.subtitle ? <Text style={ui.subheading}>{course.subtitle}</Text> : null}
              <Text style={ui.meta}>
                {course.lessonCount} lessons · {course.durationMinutes} min
                {course.instructor ? ` · ${course.instructor.displayName}` : ''}
              </Text>
            </View>

            {course.description ? (
              <View style={ui.card}>
                <Text style={ui.cardTitle}>About this course</Text>
                <Text style={ui.cardText}>{course.description}</Text>
              </View>
            ) : null}

            {course.outcomes.length > 0 ? (
              <View style={ui.card}>
                <Text style={ui.cardTitle}>What you will learn</Text>
                {course.outcomes.map((outcome) => (
                  <Text key={outcome} style={ui.cardText}>
                    • {outcome}
                  </Text>
                ))}
              </View>
            ) : null}

            {course.requirements.length > 0 ? (
              <View style={ui.card}>
                <Text style={ui.cardTitle}>Requirements</Text>
                {course.requirements.map((item) => (
                  <Text key={item} style={ui.cardText}>
                    • {item}
                  </Text>
                ))}
              </View>
            ) : null}

            {enrolled ? (
              <View style={ui.card}>
                <Text style={ui.cardTitle}>You are enrolled</Text>
                <Text style={ui.cardText}>This course is now in My Courses on your dashboard.</Text>
              </View>
            ) : course.accessType === 'free' ? (
              session ? (
                <>
                  <ErrorNote message={enrolError} />
                  <PrimaryButton title="Enrol for free" onPress={handleEnrol} loading={enrolling} />
                </>
              ) : (
                <PrimaryButton title="Sign in to enrol" onPress={() => router.replace('/login')} />
              )
            ) : (
              <View style={ui.card}>
                <Text style={ui.cardTitle}>{formatPrice(course)}</Text>
                <Text style={ui.cardText}>
                  Paid courses can be bought on the ednori website. Sign in there with the same account, then
                  come back to see the course in your dashboard.
                </Text>
              </View>
            )}

            {session && quiz ? (
              <View style={ui.card}>
                <Text style={ui.cardTitle}>Course quiz: {quiz.title}</Text>
                <Text style={ui.cardText}>
                  Pass mark {quiz.passPercent}% · {quiz.questionCount} questions
                  {quiz.timeLimitMinutes ? ` · ${quiz.timeLimitMinutes} min` : ''}
                </Text>
                <Text style={ui.meta}>
                  Attempts used {quiz.attemptsUsed}
                  {quiz.attemptLimit !== null ? ` of ${quiz.attemptLimit}` : ''} · Best score{' '}
                  {quiz.bestPercent === null ? '—' : `${quiz.bestPercent}%`}
                </Text>
                <PrimaryButton
                  title={quiz.inProgressAttemptId ? 'Resume quiz' : quiz.passed ? 'Take quiz again' : 'Start quiz'}
                  onPress={() => router.push(`/quiz/${course.id}`)}
                />
              </View>
            ) : null}

            <View style={styles.reviewHeader}>
              <Text style={ui.sectionTitle}>Reviews</Text>
              {session && course ? (
                <PrimaryButton
                  title={reviews?.reviews.some((review) => review.isMine) ? 'Edit your review' : 'Write a review'}
                  variant="secondary"
                  onPress={() =>
                    router.push({
                      pathname: '/review/[courseId]',
                      params: { courseId: course.id, slug: course.slug },
                    })
                  }
                />
              ) : null}
            </View>
            {reviews && reviews.summary.reviewCount > 0 ? (
              <View style={ui.card}>
                <Text style={ui.cardTitle}>
                  {reviews.summary.average.toFixed(1)} out of 5 · {reviews.summary.reviewCount}{' '}
                  {reviews.summary.reviewCount === 1 ? 'review' : 'reviews'}
                </Text>
                {reviews.reviews.map((review) => (
                  <View key={review.id} style={styles.reviewRow}>
                    <Text style={styles.reviewAuthor}>
                      {review.authorName}
                      {review.isMine ? ' (you)' : ''}
                    </Text>
                    <Text style={styles.reviewStars}>
                      {'★'.repeat(review.rating)}
                      {'☆'.repeat(5 - review.rating)}
                    </Text>
                    {review.body ? <Text style={ui.cardText}>{review.body}</Text> : null}
                    {review.helpfulCount > 0 ? (
                      <Text style={ui.meta}>
                        {review.helpfulCount} {review.helpfulCount === 1 ? 'learner found' : 'learners found'} this helpful
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : (
              <Text style={ui.cardText}>No reviews yet. Be the first to share your experience.</Text>
            )}

            <Text style={ui.sectionTitle}>Curriculum</Text>
            {course.chapters.length === 0 ? (
              <Text style={ui.cardText}>The curriculum is not published yet.</Text>
            ) : (
              course.chapters.map((chapter) => (
                <View key={chapter.id} style={ui.card}>
                  <Text style={ui.cardTitle}>{chapter.title}</Text>
                  {chapter.lessons.map((lesson) => (
                    <Pressable
                      key={lesson.id}
                      style={styles.lessonRow}
                      disabled={lesson.locked}
                      onPress={() => router.push(`/learn/${course.id}/${lesson.id}`)}
                      accessibilityRole={lesson.locked ? undefined : 'button'}
                    >
                      <Text style={styles.lessonTitle}>
                        {lesson.position}. {lesson.title}
                      </Text>
                      <Text style={ui.meta}>
                        {lesson.isPreview ? 'Preview' : lesson.locked ? 'Locked' : 'Open'}
                        {lesson.durationSeconds ? ` · ${Math.round(lesson.durationSeconds / 60)} min` : ''}
                      </Text>
                    </Pressable>
                  ))}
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
  header: { gap: 6, marginTop: 4 },
  category: { color: colors.violet, fontSize: 13, fontWeight: '700' },
  loader: { marginVertical: 40 },
  lessonRow: { paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.line, gap: 2 },
  lessonTitle: { color: colors.text, fontSize: 14, fontWeight: '600' },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  reviewRow: { gap: 4, paddingTop: 10, marginTop: 10, borderTopWidth: 1, borderTopColor: colors.line },
  reviewAuthor: { color: colors.text, fontSize: 14, fontWeight: '700' },
  reviewStars: { color: '#FBBF24', fontSize: 14 },
});
