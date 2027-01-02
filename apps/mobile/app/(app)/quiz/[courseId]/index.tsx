import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Logo, RoundButton } from '../../../../components/brand';
import { ErrorNote, PrimaryButton, Screen, styles as ui } from '../../../../components/ui';
import { ApiError, getCourseQuiz, startCourseQuizAttempt } from '../../../../lib/api';
import { colors, gradients } from '../../../../lib/theme';
import type { StudentQuiz } from '../../../../lib/types';

/** Course quiz entry (SN-QZ-001 Phase 3): summary and start or resume the attempt. */
export default function QuizStartScreen() {
  const router = useRouter();
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  const [quiz, setQuiz] = useState<StudentQuiz | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [startError, setStartError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    try {
      setQuiz(await getCourseQuiz(courseId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load the quiz.');
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function start(): Promise<void> {
    if (!courseId || !quiz) return;
    setStartError(null);
    if (quiz.inProgressAttemptId) {
      router.push(`/quiz/${courseId}/attempt/${quiz.inProgressAttemptId}`);
      return;
    }
    setStarting(true);
    try {
      const attemptId = await startCourseQuizAttempt(courseId);
      router.push(`/quiz/${courseId}/attempt/${attemptId}`);
    } catch (err) {
      setStartError(err instanceof ApiError ? err.message : 'Cannot start the quiz.');
    } finally {
      setStarting(false);
    }
  }

  const attemptsLeft =
    quiz && quiz.attemptLimit !== null ? Math.max(0, quiz.attemptLimit - quiz.attemptsUsed) : null;

  const statusLabel = quiz
    ? quiz.passed
      ? 'Passed'
      : quiz.attemptsUsed > 0
        ? 'Not passed'
        : 'New'
    : '';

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
        ) : !quiz ? (
          <View style={[ui.card, styles.emptyCard]}>
            <View style={styles.emptyIcon}>
              <Ionicons name="help-buoy-outline" size={28} color={colors.textMuted} />
            </View>
            <Text style={ui.cardTitle}>No quiz is open for this course yet</Text>
            <Text style={[ui.cardText, { textAlign: 'center' }]}>
              Either you are not enrolled in this course, or the instructor has not published its quiz.
            </Text>
          </View>
        ) : (
          <>
            <LinearGradient
              colors={gradients.hero}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.hero}
            >
              <View style={styles.heroGlow} />
              <View style={styles.heroIconWrap}>
                <LinearGradient colors={gradients.purple} style={styles.heroIcon}>
                  <Ionicons name="help-buoy" size={26} color="#FFFFFF" />
                </LinearGradient>
              </View>
              <Text style={styles.kicker}>Course Quiz</Text>
              <Text style={styles.heroTitle}>{quiz.title}</Text>
              <View style={styles.pillRow}>
                <View style={styles.heroPill}>
                  <Ionicons name="list-outline" size={13} color={colors.violet} />
                  <Text style={styles.heroPillText}>{quiz.questionCount} questions</Text>
                </View>
                <View style={styles.heroPill}>
                  <Ionicons name="ribbon-outline" size={13} color={colors.violet} />
                  <Text style={styles.heroPillText}>{quiz.passPercent}% to pass</Text>
                </View>
                <View style={styles.heroPill}>
                  <Ionicons name="time-outline" size={13} color={colors.violet} />
                  <Text style={styles.heroPillText}>
                    {quiz.timeLimitMinutes ? `${quiz.timeLimitMinutes} min` : 'No time limit'}
                  </Text>
                </View>
                {quiz.attemptLimit !== null ? (
                  <View style={styles.heroPill}>
                    <Ionicons name="repeat-outline" size={13} color={colors.violet} />
                    <Text style={styles.heroPillText}>{quiz.attemptLimit} attempts</Text>
                  </View>
                ) : null}
              </View>
            </LinearGradient>

            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <Ionicons name="trophy-outline" size={19} color={colors.gold} />
                <Text style={styles.statValue}>
                  {quiz.bestPercent === null ? '—' : `${quiz.bestPercent}%`}
                </Text>
                <Text style={styles.statLabel}>Best score</Text>
              </View>
              <View style={styles.statCard}>
                <Ionicons name="repeat-outline" size={19} color={colors.violet} />
                <Text style={styles.statValue}>
                  {quiz.attemptsUsed}
                  {quiz.attemptLimit !== null ? `/${quiz.attemptLimit}` : ''}
                </Text>
                <Text style={styles.statLabel}>Attempts</Text>
              </View>
              <View style={styles.statCard}>
                <Ionicons
                  name={quiz.passed ? 'checkmark-circle-outline' : 'speedometer-outline'}
                  size={19}
                  color={quiz.passed ? colors.success : colors.ember}
                />
                <Text
                  style={[styles.statValue, quiz.passed ? { color: colors.success } : null]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {statusLabel}
                </Text>
                <Text style={styles.statLabel}>Status</Text>
              </View>
            </View>

            <ErrorNote message={startError} />

            {quiz.inProgressAttemptId ? (
              <PrimaryButton
                title="Resume Quiz"
                icon="play"
                onPress={() => void start()}
                loading={starting}
              />
            ) : attemptsLeft !== null && attemptsLeft <= 0 ? (
              <View style={[ui.card, styles.limitCard]}>
                <Ionicons name="lock-closed-outline" size={20} color={colors.ember} />
                <Text style={[ui.cardText, { flex: 1 }]}>
                  You have used all attempts for this quiz. The instructor can reset the limit if needed.
                </Text>
              </View>
            ) : (
              <PrimaryButton
                title={quiz.passed ? 'Take Quiz Again' : 'Start Quiz'}
                icon="arrow-forward"
                onPress={() => void start()}
                loading={starting}
              />
            )}

            <View style={ui.card}>
              <View style={styles.cardHead}>
                <Ionicons name="information-circle-outline" size={18} color={colors.violet} />
                <Text style={ui.cardTitle}>Before You Start</Text>
              </View>
              <View style={styles.tipRow}>
                <Ionicons name="alarm-outline" size={16} color={colors.ember} style={styles.tipIcon} />
                <Text style={[ui.cardText, styles.tipText]}>
                  Answer the questions in one sitting. If a time limit is set, the quiz submits itself when
                  time runs out.
                </Text>
              </View>
              <View style={styles.tipRow}>
                <Ionicons name="checkmark-done-outline" size={16} color={colors.ember} style={styles.tipIcon} />
                <Text style={[ui.cardText, styles.tipText]}>
                  Your score and the correct answers show after you submit.
                </Text>
              </View>
              {quiz.attemptsUsed > 0 && !quiz.inProgressAttemptId ? (
                <View style={styles.tipRow}>
                  <Ionicons name="refresh-outline" size={16} color={colors.ember} style={styles.tipIcon} />
                  <Text style={[ui.cardText, styles.tipText]}>
                    {attemptsLeft === null
                      ? 'You can retake this quiz as often as you need.'
                      : `${attemptsLeft} ${attemptsLeft === 1 ? 'attempt' : 'attempts'} left for this quiz.`}
                  </Text>
                </View>
              ) : null}
            </View>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: 48, gap: 14 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  loader: { marginVertical: 60 },
  emptyCard: { alignItems: 'center', paddingVertical: 26, gap: 8 },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  hero: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#4B2CA3',
    padding: 18,
    gap: 8,
    overflow: 'hidden',
  },
  heroGlow: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    right: -80,
    top: -80,
    backgroundColor: 'rgba(255,138,31,0.16)',
  },
  heroIconWrap: { marginBottom: 2 },
  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kicker: {
    color: colors.ember,
    fontSize: 12.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  heroTitle: { color: colors.text, fontSize: 25, fontWeight: '800', letterSpacing: -0.5, lineHeight: 31 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(19,11,43,0.65)',
    borderColor: 'rgba(167,139,250,0.35)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  heroPillText: { color: colors.textSecondary, fontSize: 11.5, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 8 },
  statCard: {
    flex: 1,
    backgroundColor: colors.raised,
    borderColor: colors.lineSoft,
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 3,
  },
  statValue: { color: colors.text, fontSize: 18, fontWeight: '800' },
  statLabel: { color: colors.textMuted, fontSize: 10.5, fontWeight: '600' },
  limitCard: { flexDirection: 'row', alignItems: 'center', gap: 10, borderColor: 'rgba(255,138,31,0.4)' },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tipRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  tipIcon: { marginTop: 2 },
  tipText: { flex: 1 },
});
