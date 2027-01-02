import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { ErrorNote, PageHeader, PrimaryButton, Screen, styles as ui } from '../../../components/ui';
import { ApiError, getQuizAttempt } from '../../../lib/api';
import { colors } from '../../../lib/theme';
import type { QuizAttempt } from '../../../lib/types';

/** Answer Review (page 74). */
export default function QuizAnswerReviewScreen() {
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
      setError(err instanceof ApiError ? err.message : 'Cannot load answer review.');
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
        <Text style={ui.heading}>Answer Review</Text>
        {loading ? (
          <ActivityIndicator color={colors.ember} style={{ marginVertical: 40 }} />
        ) : error ? (
          <ErrorNote message={error} />
        ) : attempt ? (
          <>
            {attempt.questions.map((question, index) => (
              <View key={question.id} style={ui.card}>
                <Text style={ui.cardTitle}>
                  {index + 1}. {question.prompt}
                </Text>
                {question.options.map((option) => {
                  const correct = question.correctOptionIds?.includes(option.id);
                  return (
                    <Text key={option.id} style={[ui.cardText, correct ? { color: colors.success, fontWeight: '700' } : null]}>
                      {correct ? '✓ ' : '• '}{option.text}
                    </Text>
                  );
                })}
                {question.explanation ? <Text style={ui.meta}>{question.explanation}</Text> : null}
              </View>
            ))}
            <PrimaryButton title="Back to Results" variant="secondary" onPress={() => router.back()} />
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
