import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Logo, RoundButton } from '../../../components/brand';
import { CourseArt } from '../../../components/course-art';
import { ErrorNote, PrimaryButton, Screen, styles as ui } from '../../../components/ui';
import { ApiError, enrol, getCourse, getCourseQuiz, getCourseReviews, listEnrolments } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import { colors, formatMinutes, formatSeconds, gradients } from '../../../lib/theme';
import type { CourseDetail, CourseReviewPage, EnrolmentSummary, StudentQuiz } from '../../../lib/types';

function formatPrice(course: CourseDetail): string {
  if (course.accessType === 'free') return 'Free';
  const { amount, currency } = course.price;
  const value = (amount / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
  return currency === 'NGN' ? `\u20A6${value}` : `${currency} ${value}`;
}

type DetailTab = 'overview' | 'curriculum' | 'reviews';

/** Course detail with Overview, Curriculum and Reviews tabs (mockup pages 41–44). */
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
  const [tab, setTab] = useState<DetailTab>('overview');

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
      const enrolments = await listEnrolments(60).catch(() => [] as EnrolmentSummary[]);
      setEnrolled(enrolments.some((item) => item.courseId === detail.id && item.status !== 'cancelled'));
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

  const hasMyReview = Boolean(reviews?.reviews.some((review) => review.isMine));
  const tabs: { key: DetailTab; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'curriculum', label: 'Curriculum' },
    { key: 'reviews', label: 'Reviews' },
  ];

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <RoundButton icon="arrow-back" label="Go back" onPress={() => router.back()} />
          <Logo size="sm" />
          <View style={{ width: 42 }} />
        </View>

        {loading ? (
          <ActivityIndicator color={colors.ember} style={styles.loader} />
        ) : error ? (
          <>
            <ErrorNote message={error} />
            <PrimaryButton title="Try Again" variant="secondary" onPress={() => void load()} />
          </>
        ) : course ? (
          <>
            <CourseArt
              title={course.title}
              height={168}
              icon="school"
              badge={course.category.name}
              badgeTone="purple"
            />

            <View style={styles.heroInfo}>
              <View style={ui.row}>
                <Text style={styles.category}>{course.category.name}</Text>
                <Text style={ui.meta}>· {course.level}</Text>
                <Text style={ui.meta}>· {course.accessType === 'free' ? 'Free' : 'Paid'}</Text>
              </View>
              <Text style={ui.heading}>{course.title}</Text>
              {course.subtitle ? <Text style={ui.subheading}>{course.subtitle}</Text> : null}
              <View style={styles.metaRow}>
                <View style={styles.metaPill}>
                  <Ionicons name="book-outline" size={13} color={colors.violet} />
                  <Text style={styles.metaPillText}>{course.lessonCount} lessons</Text>
                </View>
                {course.durationMinutes > 0 ? (
                  <View style={styles.metaPill}>
                    <Ionicons name="time-outline" size={13} color={colors.violet} />
                    <Text style={styles.metaPillText}>{formatMinutes(course.durationMinutes)}</Text>
                  </View>
                ) : null}
                {course.instructor ? (
                  <View style={styles.metaPill}>
                    <Ionicons name="person-outline" size={13} color={colors.violet} />
                    <Text style={styles.metaPillText}>{course.instructor.displayName}</Text>
                  </View>
                ) : null}
              </View>
            </View>

            {enrolled ? (
              <View style={styles.enrolledNote}>
                <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                <Text style={styles.enrolledText}>You are enrolled. This course is in My Courses.</Text>
              </View>
            ) : course.accessType === 'free' ? (
              <>
                <ErrorNote message={enrolError} />
                {session ? (
                  <PrimaryButton
                    title="Enrol for Free"
                    icon="arrow-forward"
                    onPress={handleEnrol}
                    loading={enrolling}
                  />
                ) : (
                  <PrimaryButton title="Sign In to Enrol" onPress={() => router.replace('/login')} />
                )}
              </>
            ) : (
              <View style={ui.card}>
                <Text style={styles.price}>{formatPrice(course)}</Text>
                <Text style={ui.cardText}>
                  Paid courses can be bought on the ednori website. Sign in there with the same account, then
                  come back to see the course in your dashboard.
                </Text>
              </View>
            )}

            <View style={styles.tabs}>
              {tabs.map((item) => {
                const active = tab === item.key;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => setTab(item.key)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={styles.tabPress}
                  >
                    {active ? (
                      <LinearGradient colors={gradients.purple} style={styles.tab}>
                        <Text style={styles.tabTextActive}>{item.label}</Text>
                      </LinearGradient>
                    ) : (
                      <View style={[styles.tab, styles.tabIdle]}>
                        <Text style={styles.tabText}>{item.label}</Text>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>

            {tab === 'overview' ? (
              <>
                {session && quiz ? (
                  <View style={styles.quizCard}>
                    <View style={styles.quizHead}>
                      <View style={styles.quizIcon}>
                        <Ionicons name="help-buoy-outline" size={20} color={colors.violet} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={ui.cardTitle}>Course Quiz</Text>
                        <Text style={ui.cardText}>{quiz.title}</Text>
                      </View>
                    </View>
                    <Text style={ui.meta}>
                      Pass mark {quiz.passPercent}% · {quiz.questionCount} questions
                      {quiz.timeLimitMinutes ? ` · ${quiz.timeLimitMinutes} min` : ''}
                    </Text>
                    <Text style={ui.meta}>
                      Attempts used {quiz.attemptsUsed}
                      {quiz.attemptLimit !== null ? ` of ${quiz.attemptLimit}` : ''} · Best score{' '}
                      {quiz.bestPercent === null ? '—' : `${quiz.bestPercent}%`}
                    </Text>
                    <PrimaryButton
                      title={quiz.inProgressAttemptId ? 'Resume Quiz' : quiz.passed ? 'Take Quiz Again' : 'Start Quiz'}
                      onPress={() => router.push(`/quiz/${course.id}`)}
                    />
                  </View>
                ) : null}

                {course.description ? (
                  <View style={ui.card}>
                    <Text style={ui.cardTitle}>About This Course</Text>
                    <Text style={ui.cardText}>{course.description}</Text>
                  </View>
                ) : null}

                <View style={styles.detailLinks}>
                  {([
                    ['Curriculum', `/course-curriculum/${slug}`],
                    ['Instructor', `/course-instructor/${slug}`],
                    ['Reviews', `/course-reviews/${slug}`],
                    ['Requirements', `/course-requirements/${slug}`],
                    ['Objectives', `/course-objectives/${slug}`],
                  ] as [string, string][]).map(([label, href]) => (
                    <Pressable key={label} style={styles.detailLink} onPress={() => router.push(href)} accessibilityRole="button">
                      <Text style={styles.detailLinkText}>{label}</Text>
                    </Pressable>
                  ))}
                </View>

                {course.outcomes.length > 0 ? (
                  <View style={ui.card}>
                    <Text style={ui.cardTitle}>What You Will Learn</Text>
                    {course.outcomes.map((outcome) => (
                      <View key={outcome} style={styles.bulletRow}>
                        <Ionicons name="checkmark-circle" size={16} color={colors.success} style={styles.bulletIcon} />
                        <Text style={[ui.cardText, styles.bulletText]}>{outcome}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {course.requirements.length > 0 ? (
                  <View style={ui.card}>
                    <Text style={ui.cardTitle}>Requirements</Text>
                    {course.requirements.map((item) => (
                      <View key={item} style={styles.bulletRow}>
                        <Ionicons name="ellipse" size={6} color={colors.ember} style={styles.bulletIcon} />
                        <Text style={[ui.cardText, styles.bulletText]}>{item}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {course.instructor ? (
                  <View style={ui.card}>
                    <Text style={ui.cardTitle}>Instructor</Text>
                    <View style={styles.instructorRow}>
                      <LinearGradient colors={gradients.purple} style={styles.instructorAvatar}>
                        <Ionicons name="person" size={20} color="#FFFFFF" />
                      </LinearGradient>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.instructorName}>{course.instructor.displayName}</Text>
                        <Text style={ui.meta}>ednori instructor</Text>
                      </View>
                    </View>
                  </View>
                ) : null}
              </>
            ) : null}

            {tab === 'curriculum' ? (
              course.chapters.length === 0 ? (
                <View style={ui.card}>
                  <Text style={ui.cardText}>The curriculum is not published yet.</Text>
                </View>
              ) : (
                course.chapters.map((chapter, chapterIndex) => (
                  <View key={chapter.id} style={ui.card}>
                    <View style={styles.chapterHead}>
                      <LinearGradient colors={gradients.violet} style={styles.chapterBadge}>
                        <Text style={styles.chapterBadgeText}>{chapterIndex + 1}</Text>
                      </LinearGradient>
                      <Text style={styles.chapterTitle}>{chapter.title}</Text>
                    </View>
                    {chapter.lessons.map((lesson) => (
                      <Pressable
                        key={lesson.id}
                        style={styles.lessonRow}
                        disabled={lesson.locked}
                        onPress={() => router.push(`/learn/${course.id}/${lesson.id}`)}
                        accessibilityRole={lesson.locked ? undefined : 'button'}
                      >
                        <View style={[styles.lessonIcon, lesson.locked ? styles.lessonIconLocked : null]}>
                          <Ionicons
                            name={lesson.locked ? 'lock-closed' : lesson.isPreview ? 'eye-outline' : 'play'}
                            size={14}
                            color={lesson.locked ? colors.textMuted : colors.violet}
                          />
                        </View>
                        <View style={styles.lessonInfo}>
                          <Text style={styles.lessonTitle} numberOfLines={2}>
                            {lesson.position}. {lesson.title}
                          </Text>
                          <Text style={ui.meta}>
                            {lesson.isPreview ? 'Preview' : lesson.locked ? 'Locked' : 'Open'}
                            {lesson.durationSeconds ? ` · ${formatSeconds(lesson.durationSeconds)}` : ''}
                          </Text>
                        </View>
                        {!lesson.locked ? (
                          <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                        ) : null}
                      </Pressable>
                    ))}
                  </View>
                ))
              )
            ) : null}

            {tab === 'reviews' ? (
              <>
                <View style={styles.reviewActions}>
                  <Text style={ui.sectionTitle}>Learner Reviews</Text>
                  {session ? (
                    <PrimaryButton
                      title={hasMyReview ? 'Edit Review' : 'Write a Review'}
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
                  <>
                    <LinearGradient colors={gradients.card} style={styles.ratingCard}>
                      <Text style={styles.ratingNumber}>{reviews.summary.average.toFixed(1)}</Text>
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text style={styles.stars}>
                          {'★'.repeat(Math.round(reviews.summary.average))}
                          {'☆'.repeat(5 - Math.round(reviews.summary.average))}
                        </Text>
                        <Text style={ui.meta}>
                          {reviews.summary.reviewCount} {reviews.summary.reviewCount === 1 ? 'review' : 'reviews'}
                        </Text>
                      </View>
                      <Ionicons name="chatbubble-ellipses-outline" size={26} color={colors.violet} />
                    </LinearGradient>
                    {reviews.reviews.map((review) => (
                      <View key={review.id} style={ui.card}>
                        <View style={styles.reviewHead}>
                          <LinearGradient colors={gradients.violet} style={styles.reviewAvatar}>
                            <Text style={styles.reviewAvatarText}>
                              {review.authorName.trim().charAt(0).toUpperCase() || 'L'}
                            </Text>
                          </LinearGradient>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.reviewAuthor}>
                              {review.authorName}
                              {review.isMine ? ' (you)' : ''}
                            </Text>
                            <Text style={styles.reviewStars}>
                              {'★'.repeat(review.rating)}
                              {'☆'.repeat(5 - review.rating)}
                            </Text>
                          </View>
                        </View>
                        {review.body ? <Text style={ui.cardText}>{review.body}</Text> : null}
                        {review.helpfulCount > 0 ? (
                          <Text style={ui.meta}>
                            {review.helpfulCount} {review.helpfulCount === 1 ? 'learner found' : 'learners found'} this helpful
                          </Text>
                        ) : null}
                      </View>
                    ))}
                  </>
                ) : (
                  <View style={[ui.card, styles.emptyReviews]}>
                    <Ionicons name="chatbubbles-outline" size={28} color={colors.textMuted} />
                    <Text style={ui.cardTitle}>No reviews yet</Text>
                    <Text style={[ui.cardText, { textAlign: 'center' }]}>
                      Be the first to share your experience with this course.
                    </Text>
                  </View>
                )}
              </>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: 48, gap: 14 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  loader: { marginVertical: 60 },
  heroInfo: { gap: 6 },
  category: { color: colors.violet, fontSize: 12.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.6 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  metaPillText: { color: colors.textSecondary, fontSize: 11.5, fontWeight: '600' },
  price: { color: colors.ember, fontSize: 20, fontWeight: '800' },
  enrolledNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(52,211,153,0.12)',
    borderColor: 'rgba(52,211,153,0.4)',
    borderWidth: 1,
    borderRadius: 16,
    padding: 13,
  },
  enrolledText: { color: colors.success, fontSize: 13.5, fontWeight: '700', flex: 1 },
  tabs: { flexDirection: 'row', gap: 8, marginTop: 2 },
  tabPress: { flex: 1 },
  tab: { borderRadius: 999, paddingVertical: 10, alignItems: 'center', justifyContent: 'center' },
  tabIdle: { backgroundColor: colors.raised, borderColor: colors.line, borderWidth: 1 },
  tabText: { color: colors.textSecondary, fontSize: 13.5, fontWeight: '700' },
  tabTextActive: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  quizCard: {
    backgroundColor: colors.raised,
    borderColor: '#4B2CA3',
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    gap: 8,
  },
  quizHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  quizIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: 'rgba(167,139,250,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  bulletIcon: { marginTop: 3 },
  bulletText: { flex: 1 },
  instructorRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  instructorAvatar: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  instructorName: { color: colors.text, fontSize: 15, fontWeight: '700' },
  chapterHead: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 2 },
  chapterBadge: { width: 26, height: 26, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  chapterBadgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  chapterTitle: { color: colors.text, fontSize: 15.5, fontWeight: '800', flex: 1 },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.lineSoft,
  },
  lessonIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(167,139,250,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lessonIconLocked: { backgroundColor: colors.overlay },
  lessonInfo: { flex: 1, gap: 2 },
  lessonTitle: { color: colors.text, fontSize: 13.5, fontWeight: '600', lineHeight: 19 },
  reviewActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
  ratingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.lineSoft,
    padding: 16,
  },
  ratingNumber: { color: colors.text, fontSize: 36, fontWeight: '800', letterSpacing: -1 },
  stars: { color: colors.gold, fontSize: 16, letterSpacing: 2 },
  reviewHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  reviewAvatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  reviewAvatarText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  reviewAuthor: { color: colors.text, fontSize: 14, fontWeight: '700' },
  reviewStars: { color: colors.gold, fontSize: 13 },
  emptyReviews: { alignItems: 'center', paddingVertical: 26 },
  detailLinks: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  detailLink: { backgroundColor: colors.raised, borderColor: colors.lineSoft, borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  detailLinkText: { color: colors.textSecondary, fontSize: 12.5, fontWeight: '700' },
});
