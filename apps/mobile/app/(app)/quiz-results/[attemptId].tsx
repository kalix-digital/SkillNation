import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../components/ui';
import { ApiError, getQuizAttempt } from '../../../lib/api';
import { colors } from '../../../lib/theme';
import type { QuizAttempt } from '../../../lib/types';

/** Quiz Results (page 73). */
export default function QuizResultsScreen() {
  const router = useRouter();
  const { attemptId } = useLocalSearchParams<{ attemptId: string }>();
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!attemptId) return;
    setLoading(true);
    setError(null);
    try {
      setAttempt(await getQuizAttempt(attemptId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cannot load results.');
    } finally {
      setLoading(false);
    }
  }, [attemptId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={ui.content} showsVerticalScrollIndicator={false}>
        <PageHeader />
        <Text style={ui.heading}>Quiz Results</Text>
        {loading ? (
          <ActivityIndicator color={colors.ember} style={{ marginVertical: 40 }} />
        ) : error ? (
          <ErrorNote message={error} />
        ) : attempt ? (
          <>
            <Text style={ui.subheading}>{attempt.title}</Text>
            <View style={ui.card}>
              <Text style={styles.big}>{attempt.scorePercent ?? 0}%</Text>
              <Text style={ui.meta}>{attempt.passed ? 'Passed' : 'Not passed'} · pass mark {attempt.passPercent}%</Text>
              <Text style={ui.meta}>
                {attempt.answeredCount} answered · {attempt.unansweredCount} unanswered
              </Text>
            </View>
            <PrimaryButton title="Review Answers" icon="list-outline" onPress={() => router.push(`/quiz-answer-review/${attemptId}`)} />
            <PrimaryButton title="Back to My Quizzes" variant="secondary" onPress={() => router.replace('/my-quizzes')} />
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  big: { color: colors.ember, fontSize: 40, fontWeight: '800' },
});
