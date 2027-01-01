import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ApiError, getCourseQuiz, startCourseQuizAttempt } from '../../../../lib/api';
import type { StudentQuiz } from '../../../../lib/types';
import { ErrorNote, PrimaryButton, Screen, styles as ui } from '../../../../components/ui';
import { colors } from '../../../../lib/theme';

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
        ) : !quiz ? (
          <View style={ui.card}>
            <Text style={ui.cardTitle}>No quiz is open for this course yet</Text>
            <Text style={ui.cardText}>
              Either you are not enrolled in this course, or the instructor has not published its quiz.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.header}>
              <Text style={styles.kicker}>Course quiz</Text>
              <Text style={ui.heading}>{quiz.title}</Text>
              <Text style={ui.meta}>
                Pass mark {quiz.passPercent}% · {quiz.questionCount} questions
                {quiz.timeLimitMinutes ? ` · ${quiz.timeLimitMinutes} min` : ' · no time limit'}
                {quiz.attemptLimit !== null ? ` · ${quiz.attemptLimit} attempts` : ''}
              </Text>
            </View>

            <View style={ui.card}>
              <Text style={ui.cardTitle}>
                Best score: {quiz.bestPercent === null ? '—' : `${quiz.bestPercent}%`}
              </Text>
              <Text style={ui.cardText}>
                Attempts used: {quiz.attemptsUsed}
                {quiz.attemptLimit !== null ? ` of ${quiz.attemptLimit}` : ''} ·{' '}
                {quiz.passed ? 'Passed' : quiz.attemptsUsed > 0 ? 'Not passed yet' : 'Not attempted'}
              </Text>
            </View>

            <ErrorNote message={startError} />

            {quiz.inProgressAttemptId ? (
              <PrimaryButton title="Resume quiz" onPress={() => void start()} loading={starting} />
            ) : attemptsLeft !== null && attemptsLeft <= 0 ? (
              <View style={ui.card}>
                <Text style={ui.cardText}>
                  You have used all attempts for this quiz. The instructor can reset the limit if needed.
                </Text>
              </View>
            ) : (
              <PrimaryButton
                title={quiz.passed ? 'Take quiz again' : 'Start quiz'}
                onPress={() => void start()}
                loading={starting}
              />
            )}

            <View style={ui.card}>
              <Text style={ui.cardTitle}>Before you start</Text>
              <Text style={ui.cardText}>
                • Answer the questions in one sitting. If a time limit is set, the quiz submits itself when
                time runs out.
              </Text>
              <Text style={ui.cardText}>• Your score and the correct answers show after you submit.</Text>
            </View>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: 6, marginTop: 4 },
  kicker: { color: colors.violet, fontSize: 13, fontWeight: '700' },
  loader: { marginVertical: 40 },
});
